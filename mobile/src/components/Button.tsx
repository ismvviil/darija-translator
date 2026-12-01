import { ActivityIndicator, Pressable, Text } from 'react-native';

import { colors, styles } from '../theme';

type Props = {
  title: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  busy?: boolean;
};

export function Button({ title, onPress, primary, disabled, busy }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.button,
        primary && styles.primaryButton,
        (disabled || pressed) && styles.dimmed,
      ]}
    >
      {busy && <ActivityIndicator color={primary ? '#fff' : colors.red} />}
      <Text style={[styles.buttonText, primary && styles.primaryButtonText]}>{title}</Text>
    </Pressable>
  );
}
