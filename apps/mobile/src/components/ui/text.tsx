import { Text as RNText, type TextProps } from 'react-native';
import { colors, typography } from '@/theme/tokens';

type Variant = keyof typeof typography;

export function Text({
  variant = 'body',
  color = colors.text,
  style,
  ...props
}: TextProps & { variant?: Variant; color?: string }) {
  return <RNText style={[typography[variant], { color }, style]} {...props} />;
}
