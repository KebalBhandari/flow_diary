import { useEffect, useState } from "react";
import { View, StyleSheet, KeyboardAvoidingView, Platform } from "react-native";
import { AppModal } from "./AppModal";
import { Text } from "react-native-paper";
import useTheme from "../store/themeStore";
import { type } from "../config/theme";
import { Button, Field } from "./ui";

export const PasswordModal = ({ visible, title, message, confirm, allowEmpty, submitLabel = "Continue", busy, onSubmit, onCancel }) => {
  const { currentTheme: theme } = useTheme();
  const s = getStyles(theme);
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (visible) {
      setPassword("");
      setAgain("");
      setError("");
    }
  }, [visible]);

  const submit = () => {
    if (!password && !allowEmpty) return setError("Enter the password");
    if (password && password.length < 8 && confirm) return setError("Use at least 8 characters");
    if (confirm && password !== again) return setError("The passwords do not match");
    onSubmit(password);
  };

  return (
    <AppModal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView style={s.backdrop} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={s.sheet}>
          <Text style={s.title}>{title}</Text>
          {!!message && <Text style={s.message}>{message}</Text>}
          <Field
            placeholder={allowEmpty ? "Password (optional)" : "Password"}
            value={password}
            onChangeText={(v) => {
              setError("");
              setPassword(v);
            }}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
            style={s.field}
          />
          {confirm && !!password && (
            <Field
              placeholder="Same password again"
              value={again}
              onChangeText={(v) => {
                setError("");
                setAgain(v);
              }}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              style={s.fieldSmall}
            />
          )}
          <Text style={[s.error, !error && { opacity: 0 }]}>{error || " "}</Text>
          <View style={s.actions}>
            <Button label="Cancel" variant="cancel" onPress={onCancel} style={s.action} disabled={busy} />
            <Button label={submitLabel} onPress={submit} style={s.action} loading={busy} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </AppModal>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: 24,
      backgroundColor: theme.colors.backdrop,
    },
    sheet: {
      width: "100%",
      maxWidth: 440,
      borderRadius: 16,
      padding: 20,
      backgroundColor: theme.colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.outline,
    },
    title: {
      fontFamily: type.uiMedium,
      fontSize: 18,
      lineHeight: 24,
      color: theme.colors.onSurface,
    },
    message: {
      fontFamily: type.ui,
      fontSize: 14,
      lineHeight: 20,
      marginTop: 8,
      color: theme.colors.onSurfaceVariant,
    },
    field: {
      marginTop: 20,
    },
    fieldSmall: {
      marginTop: 8,
    },
    error: {
      fontFamily: type.ui,
      fontSize: 13,
      lineHeight: 20,
      marginTop: 8,
      color: theme.colors.error,
    },
    actions: {
      flexDirection: "row",
      gap: 8,
      marginTop: 8,
    },
    action: {
      flex: 1,
    },
  });
