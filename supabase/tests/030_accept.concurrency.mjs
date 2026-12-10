// Teste de concorrência do aceite: duas transações tentam ocupar a ÚLTIMA vaga ao mesmo tempo.
// Precisa de dados commitados (duas conexões), então cria tudo com sufixo aleatório e apaga no fim.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export default async function run({ connectionString, helpers, pg }) {
  const tag = randomUUID().slice(0, 8);
  const admin = new pg.Client({ connectionString });
  const a = new pg.Client({ connectionString });
  const b = new pg.Client({ connectionString });
  await Promise.all([admin.connect(), a.connect(), b.connect()]);
  const created = {};

  const asUser = (uid) =>
    `select set_config('request.jwt.claims', '{"sub":"${uid}","role":"authenticated"}', true),
            set_config('role', 'authenticated', true);`;

  try {
    // ---------- setup (commitado) ----------
    await admin.query(helpers);
    const one = async (sql, params) => (await admin.query(sql, params)).rows[0];
    created.driver = (
      await one(`select tests.create_user($1, 'Concorrência Condutor') as id`, [
        `cc.driver.${tag}@ufrj.br`,
      ])
    ).id;
    created.p1 = (
      await one(`select tests.create_user($1, 'Concorrência P1') as id`, [`cc.p1.${tag}@ufrj.br`])
    ).id;
    created.p2 = (
      await one(`select tests.create_user($1, 'Concorrência P2') as id`, [`cc.p2.${tag}@ufrj.br`])
    ).id;
    await admin.query(`select tests.approve_driver($1)`, [created.driver]);
    await admin.query(`select tests.give_rg($1), tests.give_rg($2)`, [created.p1, created.p2]);
    created.campus = (
      await one(
        `insert into public.campuses (name, short_name, address, lat, lng)
         values ($1, 'CC', 'Fundão', -22.86, -43.23) returning id`,
        [`Campus Concorrência ${tag}`],
      )
    ).id;
    const vehicle = (
      await one(
        `insert into public.vehicles (owner_id, plate, brand, model, color)
         values ($1, $2, 'Fiat', 'Uno', 'Azul') returning id`,
        [
          created.driver,
          `CCC${Math.floor(Math.random() * 10)}A${String(Math.floor(Math.random() * 100)).padStart(2, '0')}`,
        ],
      )
    ).id;

    await admin.query('begin');
    await admin.query(asUser(created.driver));
    const ride = (
      await one(
        `select public.publish_ride($1, 'ida', $2, 'Tijuca', 'Origem', -22.92, -43.22, 'Destino', -22.86, -43.23,
                now() + interval '1 day', 1::smallint, 500) as id`,
        [vehicle, created.campus],
      )
    ).id;
    await admin.query('commit');

    const request = async (uid) => {
      await admin.query('begin');
      await admin.query(asUser(uid));
      const id = (
        await one(`select public.request_seat($1, 'Embarque', -22.92, -43.22) as id`, [ride])
      ).id;
      await admin.query('commit');
      return id;
    };
    const r1 = await request(created.p1);
    const r2 = await request(created.p2);

    // ---------- corrida ----------
    await a.query('begin');
    await a.query(asUser(created.driver));
    await b.query('begin');
    await b.query(asUser(created.driver));

    await a.query('select public.accept_request($1)', [r1]); // A trava a carona
    const bPromise = b.query('select public.accept_request($1)', [r2]).then(
      () => 'ok',
      (err) => err.message,
    ); // B fica bloqueado no FOR UPDATE
    await new Promise((resolve) => setTimeout(resolve, 500));
    await a.query('commit');
    const bResult = await bPromise;
    await b.query('rollback');

    assert.match(bResult, /Não há vagas/, `a segunda aceitação deveria falhar, veio: ${bResult}`);
    const state = (
      await admin.query(`select status, seats_available from public.rides where id = $1`, [ride])
    ).rows[0];
    assert.equal(state.status, 'lotada');
    assert.equal(state.seats_available, 0);
    const accepted = (
      await admin.query(
        `select count(*)::int as n from public.ride_requests where ride_id = $1 and status = 'aceita'`,
        [ride],
      )
    ).rows[0].n;
    assert.equal(accepted, 1, 'exatamente uma solicitação aceita');
  } finally {
    // ---------- limpeza ----------
    await a.query('rollback').catch(() => {});
    await b.query('rollback').catch(() => {});
    await admin.query('rollback').catch(() => {});
    const users = [created.driver, created.p1, created.p2].filter(Boolean);
    if (users.length)
      await admin.query('delete from auth.users where id = any($1::uuid[])', [users]);
    if (created.campus)
      await admin.query('delete from public.campuses where id = $1', [created.campus]);
    await admin.query('drop schema if exists tests cascade');
    await Promise.all([admin.end(), a.end(), b.end()]);
  }
}
