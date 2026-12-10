export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      allowed_email_domains: {
        Row: {
          domain: string
        }
        ComputedFields: never
        Insert: {
          domain: string
        }
        Update: {
          domain?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      campuses: {
        Row: {
          active: boolean
          address: string
          id: string
          lat: number
          lng: number
          name: string
          short_name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address: string
          id?: string
          lat: number
          lng: number
          name: string
          short_name: string
        }
        Update: {
          active?: boolean
          address?: string
          id?: string
          lat?: number
          lng?: number
          name?: string
          short_name?: string
        }
        Relationships: []
      }
      documents: {
        Row: {
          created_at: string
          id: string
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          semester_ref: string | null
          status: Database["public"]["Enums"]["doc_status"]
          storage_path: string
          type: Database["public"]["Enums"]["doc_type"]
          user_id: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          semester_ref?: string | null
          status?: Database["public"]["Enums"]["doc_status"]
          storage_path: string
          type: Database["public"]["Enums"]["doc_type"]
          user_id?: string
          valid_until?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          semester_ref?: string | null
          status?: Database["public"]["Enums"]["doc_status"]
          storage_path?: string
          type?: Database["public"]["Enums"]["doc_type"]
          user_id?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          created_at: string
          id: string
          read_at: string | null
          request_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          read_at?: string | null
          request_id: string
          sender_id?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          read_at?: string | null
          request_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "ride_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_private: {
        Row: {
          address: string | null
          phone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string | null
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_private_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_path: string | null
          course: string | null
          created_at: string
          full_name: string
          id: string
          pix_key: string | null
          suspended_at: string | null
          suspended_reason: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          course?: string | null
          created_at?: string
          full_name: string
          id: string
          pix_key?: string | null
          suspended_at?: string | null
          suspended_reason?: string | null
          updated_at?: string
        }
        Update: {
          avatar_path?: string | null
          course?: string | null
          created_at?: string
          full_name?: string
          id?: string
          pix_key?: string | null
          suspended_at?: string | null
          suspended_reason?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      push_tokens: {
        Row: {
          created_at: string
          platform: string
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          platform: string
          token: string
          user_id?: string
        }
        Update: {
          created_at?: string
          platform?: string
          token?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ride_requests: {
        Row: {
          accepted_at: string | null
          cancel_reason: string | null
          canceled_at: string | null
          completed_at: string | null
          created_at: string
          id: string
          passenger_id: string
          pickup_address: string
          pickup_lat: number
          pickup_lng: number
          price_cents: number
          reject_reason: string | null
          rejected_at: string | null
          ride_id: string
          status: Database["public"]["Enums"]["request_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          cancel_reason?: string | null
          canceled_at?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          passenger_id: string
          pickup_address: string
          pickup_lat: number
          pickup_lng: number
          price_cents: number
          reject_reason?: string | null
          rejected_at?: string | null
          ride_id: string
          status?: Database["public"]["Enums"]["request_status"]
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          cancel_reason?: string | null
          canceled_at?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          passenger_id?: string
          pickup_address?: string
          pickup_lat?: number
          pickup_lng?: number
          price_cents?: number
          reject_reason?: string | null
          rejected_at?: string | null
          ride_id?: string
          status?: Database["public"]["Enums"]["request_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ride_requests_passenger_id_fkey"
            columns: ["passenger_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ride_requests_ride_id_fkey"
            columns: ["ride_id"]
            isOneToOne: false
            referencedRelation: "rides"
            referencedColumns: ["id"]
          },
        ]
      }
      ride_waypoints: {
        Row: {
          label: string
          lat: number
          lng: number
          position: number
          ride_id: string
        }
        ComputedFields: never
        Insert: {
          label: string
          lat: number
          lng: number
          position: number
          ride_id: string
        }
        Update: {
          label?: string
          lat?: number
          lng?: number
          position?: number
          ride_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ride_waypoints_ride_id_fkey"
            columns: ["ride_id"]
            isOneToOne: false
            referencedRelation: "rides"
            referencedColumns: ["id"]
          },
        ]
      }
      rides: {
        Row: {
          campus_id: string
          cancel_reason: string | null
          canceled_at: string | null
          completed_at: string | null
          created_at: string
          departure_at: string
          destination_address: string
          destination_lat: number
          destination_lng: number
          direction: Database["public"]["Enums"]["ride_direction"]
          distance_km: number | null
          driver_id: string
          duration_min: number | null
          id: string
          neighborhood: string
          origin_address: string
          origin_lat: number
          origin_lng: number
          price_cents: number
          route_polyline: string | null
          seats_available: number
          seats_total: number
          started_at: string | null
          status: Database["public"]["Enums"]["ride_status"]
          updated_at: string
          vehicle_id: string
        }
        ComputedFields: never
        Insert: {
          campus_id: string
          cancel_reason?: string | null
          canceled_at?: string | null
          completed_at?: string | null
          created_at?: string
          departure_at: string
          destination_address: string
          destination_lat: number
          destination_lng: number
          direction: Database["public"]["Enums"]["ride_direction"]
          distance_km?: number | null
          driver_id?: string
          duration_min?: number | null
          id?: string
          neighborhood: string
          origin_address: string
          origin_lat: number
          origin_lng: number
          price_cents: number
          route_polyline?: string | null
          seats_available: number
          seats_total: number
          started_at?: string | null
          status?: Database["public"]["Enums"]["ride_status"]
          updated_at?: string
          vehicle_id: string
        }
        Update: {
          campus_id?: string
          cancel_reason?: string | null
          canceled_at?: string | null
          completed_at?: string | null
          created_at?: string
          departure_at?: string
          destination_address?: string
          destination_lat?: number
          destination_lng?: number
          direction?: Database["public"]["Enums"]["ride_direction"]
          distance_km?: number | null
          driver_id?: string
          duration_min?: number | null
          id?: string
          neighborhood?: string
          origin_address?: string
          origin_lat?: number
          origin_lng?: number
          price_cents?: number
          route_polyline?: string | null
          seats_available?: number
          seats_total?: number
          started_at?: string | null
          status?: Database["public"]["Enums"]["ride_status"]
          updated_at?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rides_campus_id_fkey"
            columns: ["campus_id"]
            isOneToOne: false
            referencedRelation: "campuses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rides_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rides_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          granted_at: string
          granted_by: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          granted_by?: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      vehicles: {
        Row: {
          active: boolean
          brand: string
          color: string
          created_at: string
          id: string
          km_per_liter: number
          model: string
          owner_id: string
          plate: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          brand: string
          color: string
          created_at?: string
          id?: string
          km_per_liter?: number
          model: string
          owner_id?: string
          plate: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          brand?: string
          color?: string
          created_at?: string
          id?: string
          km_per_liter?: number
          model?: string
          owner_id?: string
          plate?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _require_admin: { Args: Record<PropertyKey, never>; Returns: string }
      _require_user: { Args: Record<PropertyKey, never>; Returns: string }
      accept_request: {
        Args: { _request_id: string }
        Returns: {
          accepted_at: string | null
          cancel_reason: string | null
          canceled_at: string | null
          completed_at: string | null
          created_at: string
          id: string
          passenger_id: string
          pickup_address: string
          pickup_lat: number
          pickup_lng: number
          price_cents: number
          reject_reason: string | null
          rejected_at: string | null
          ride_id: string
          status: Database["public"]["Enums"]["request_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "ride_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_documents: {
        Args: {
          _document_id?: string
          _status?: Database["public"]["Enums"]["doc_status"]
          _user_id?: string
        }
        Returns: {
          created_at: string
          id: string
          rejection_reason: string
          reviewed_at: string
          reviewer_name: string
          semester_ref: string
          status: Database["public"]["Enums"]["doc_status"]
          storage_path: string
          type: Database["public"]["Enums"]["doc_type"]
          user_avatar_path: string
          user_course: string
          user_email: string
          user_id: string
          user_name: string
          user_suspended: boolean
          valid_until: string
        }[]
      }
      admin_get_user: {
        Args: { _user_id: string }
        Returns: {
          avatar_path: string
          can_publish: boolean
          course: string
          created_at: string
          email: string
          full_name: string
          id: string
          phone: string
          requests_made: number
          rides_offered: number
          roles: Database["public"]["Enums"]["app_role"][]
          suspended_at: string
          suspended_reason: string
        }[]
      }
      admin_list_users: {
        Args: { _search?: string }
        Returns: {
          course: string
          created_at: string
          email: string
          full_name: string
          id: string
          pending_documents: number
          roles: Database["public"]["Enums"]["app_role"][]
          suspended_at: string
          suspended_reason: string
        }[]
      }
      admin_review_document: {
        Args: {
          _approve: boolean
          _document_id: string
          _reason?: string
          _semester_ref?: string
          _valid_until?: string
        }
        Returns: {
          created_at: string
          id: string
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          semester_ref: string | null
          status: Database["public"]["Enums"]["doc_status"]
          storage_path: string
          type: Database["public"]["Enums"]["doc_type"]
          user_id: string
          valid_until: string | null
        }
        SetofOptions: {
          from: "*"
          to: "documents"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_set_suspended: {
        Args: { _reason?: string; _suspended: boolean; _user_id: string }
        Returns: {
          avatar_path: string | null
          course: string | null
          created_at: string
          full_name: string
          id: string
          pix_key: string | null
          suspended_at: string | null
          suspended_reason: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      auto_close_stale_rides: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      can_publish_ride: { Args: { _user_id: string }; Returns: boolean }
      cancel_request: {
        Args: { _reason?: string; _request_id: string }
        Returns: {
          accepted_at: string | null
          cancel_reason: string | null
          canceled_at: string | null
          completed_at: string | null
          created_at: string
          id: string
          passenger_id: string
          pickup_address: string
          pickup_lat: number
          pickup_lng: number
          price_cents: number
          reject_reason: string | null
          rejected_at: string | null
          ride_id: string
          status: Database["public"]["Enums"]["request_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "ride_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      cancel_ride: {
        Args: { _reason: string; _ride_id: string }
        Returns: {
          campus_id: string
          cancel_reason: string | null
          canceled_at: string | null
          completed_at: string | null
          created_at: string
          departure_at: string
          destination_address: string
          destination_lat: number
          destination_lng: number
          direction: Database["public"]["Enums"]["ride_direction"]
          distance_km: number | null
          driver_id: string
          duration_min: number | null
          id: string
          neighborhood: string
          origin_address: string
          origin_lat: number
          origin_lng: number
          price_cents: number
          route_polyline: string | null
          seats_available: number
          seats_total: number
          started_at: string | null
          status: Database["public"]["Enums"]["ride_status"]
          updated_at: string
          vehicle_id: string
        }
        SetofOptions: {
          from: "*"
          to: "rides"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      complete_ride: {
        Args: { _ride_id: string }
        Returns: {
          campus_id: string
          cancel_reason: string | null
          canceled_at: string | null
          completed_at: string | null
          created_at: string
          departure_at: string
          destination_address: string
          destination_lat: number
          destination_lng: number
          direction: Database["public"]["Enums"]["ride_direction"]
          distance_km: number | null
          driver_id: string
          duration_min: number | null
          id: string
          neighborhood: string
          origin_address: string
          origin_lat: number
          origin_lng: number
          price_cents: number
          route_polyline: string | null
          seats_available: number
          seats_total: number
          started_at: string | null
          status: Database["public"]["Enums"]["ride_status"]
          updated_at: string
          vehicle_id: string
        }
        SetofOptions: {
          from: "*"
          to: "rides"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      has_pending_document: {
        Args: {
          _type: Database["public"]["Enums"]["doc_type"]
          _user_id: string
        }
        Returns: boolean
      }
      has_request_on_ride: { Args: { _ride_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_request_participant: {
        Args: { _request_id: string }
        Returns: boolean
      }
      is_ride_driver: { Args: { _ride_id: string }; Returns: boolean }
      is_suspended: { Args: { _user_id: string }; Returns: boolean }
      latest_rg_status: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["doc_status"]
      }
      mark_messages_read: { Args: { _request_id: string }; Returns: number }
      my_conversations: {
        Args: { _request_id?: string }
        Returns: {
          can_send: boolean
          departure_at: string
          destination_address: string
          i_am_driver: boolean
          last_at: string
          last_body: string
          last_sender_id: string
          origin_address: string
          other_avatar_path: string
          other_id: string
          other_name: string
          request_id: string
          request_status: Database["public"]["Enums"]["request_status"]
          ride_id: string
          ride_status: Database["public"]["Enums"]["ride_status"]
          unread_count: number
        }[]
      }
      my_driver_status: { Args: Record<PropertyKey, never>; Returns: Json }
      publish_ride: {
        Args: {
          _campus_id: string
          _departure_at: string
          _destination_address: string
          _destination_lat: number
          _destination_lng: number
          _direction: Database["public"]["Enums"]["ride_direction"]
          _distance_km?: number
          _duration_min?: number
          _neighborhood: string
          _origin_address: string
          _origin_lat: number
          _origin_lng: number
          _price_cents: number
          _route_polyline?: string
          _seats_total: number
          _vehicle_id: string
          _waypoints?: Json
        }
        Returns: string
      }
      reject_request: {
        Args: { _reason: string; _request_id: string }
        Returns: {
          accepted_at: string | null
          cancel_reason: string | null
          canceled_at: string | null
          completed_at: string | null
          created_at: string
          id: string
          passenger_id: string
          pickup_address: string
          pickup_lat: number
          pickup_lng: number
          price_cents: number
          reject_reason: string | null
          rejected_at: string | null
          ride_id: string
          status: Database["public"]["Enums"]["request_status"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "ride_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      request_seat: {
        Args: {
          _pickup_address: string
          _pickup_lat: number
          _pickup_lng: number
          _ride_id: string
        }
        Returns: string
      }
      ride_requests_for_driver: {
        Args: { _ride_id: string }
        Returns: {
          accepted_at: string
          cancel_reason: string
          created_at: string
          id: string
          passenger_avatar_path: string
          passenger_course: string
          passenger_id: string
          passenger_name: string
          passenger_rg_status: Database["public"]["Enums"]["doc_status"]
          pickup_address: string
          pickup_lat: number
          pickup_lng: number
          price_cents: number
          reject_reason: string
          status: Database["public"]["Enums"]["request_status"]
        }[]
      }
      start_ride: {
        Args: { _ride_id: string }
        Returns: {
          campus_id: string
          cancel_reason: string | null
          canceled_at: string | null
          completed_at: string | null
          created_at: string
          departure_at: string
          destination_address: string
          destination_lat: number
          destination_lng: number
          direction: Database["public"]["Enums"]["ride_direction"]
          distance_km: number | null
          driver_id: string
          duration_min: number | null
          id: string
          neighborhood: string
          origin_address: string
          origin_lat: number
          origin_lng: number
          price_cents: number
          route_polyline: string | null
          seats_available: number
          seats_total: number
          started_at: string | null
          status: Database["public"]["Enums"]["ride_status"]
          updated_at: string
          vehicle_id: string
        }
        SetofOptions: {
          from: "*"
          to: "rides"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      today_br: { Args: Record<PropertyKey, never>; Returns: string }
    }
    Enums: {
      app_role: "passenger" | "driver" | "admin"
      doc_status: "pendente" | "aprovado" | "rejeitado"
      doc_type: "rg" | "cnh" | "enrollment"
      request_status:
        | "pendente"
        | "aceita"
        | "recusada"
        | "cancelada"
        | "concluida"
      ride_direction: "ida" | "volta"
      ride_status:
        | "aberta"
        | "lotada"
        | "em_andamento"
        | "concluida"
        | "cancelada"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["passenger", "driver", "admin"],
      doc_status: ["pendente", "aprovado", "rejeitado"],
      doc_type: ["rg", "cnh", "enrollment"],
      request_status: [
        "pendente",
        "aceita",
        "recusada",
        "cancelada",
        "concluida",
      ],
      ride_direction: ["ida", "volta"],
      ride_status: [
        "aberta",
        "lotada",
        "em_andamento",
        "concluida",
        "cancelada",
      ],
    },
  },
} as const
