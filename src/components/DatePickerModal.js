import React, { useState } from "react";
import { View, StyleSheet, Platform } from "react-native";
import { Modal, Portal, Button, Text } from "react-native-paper";
import DateTimePicker from "@react-native-community/datetimepicker";
import useTheme from "../store/themeStore";
import { type } from "../config/theme";

const DatePickerModal = ({ isVisible, onClose, onConfirm, initialDate, mode = "date" }) => {
  const [date, setDate] = useState(initialDate || new Date());
  const { currentTheme: theme, isDarkMode } = useTheme();
  const styles = getStyles(theme);

  // Android's own dialog has OK and Cancel, so a value from it is final.
  const handlePickAndroid = (_event, selectedDate) => {
    onClose();
    onConfirm(selectedDate);
  };

  const handleConfirmIOS = () => {
    onConfirm(date);
    onClose();
  };

  if (!isVisible) return null;

  if (Platform.OS === "android") {
    return (
      <DateTimePicker
        testID="dateTimePicker"
        value={date}
        mode={mode}
        is24Hour={true}
        display="default"
        themeVariant={isDarkMode ? "dark" : "light"}
        onValueChange={handlePickAndroid}
        onDismiss={onClose}
      />
    );
  }

  return (
    <Portal>
      <Modal
        visible={isVisible}
        onDismiss={onClose}
        contentContainerStyle={styles.modalContainer}
      >
        <View>
          <Text style={styles.title}>
            {mode === "time" ? "Select time" : "Select date"}
          </Text>
          <DateTimePicker
            key={isDarkMode ? 'dark' : 'light'}
            testID="dateTimePicker"
            value={date}
            mode={mode}
            display={mode === "time" ? "spinner" : "inline"}
            onValueChange={(_event, selectedDate) => setDate(selectedDate)}
            themeVariant={isDarkMode ? "dark" : "light"}
            accentColor={theme.colors.primary}
            style={{ width: "100%", height: mode === "time" ? 200 : undefined }}
          />
          <Button
            mode="contained"
            onPress={handleConfirmIOS}
            style={{ marginTop: 12, borderRadius: 12, paddingHorizontal: 16 }}
            labelStyle={{ color: theme.colors.onPrimary }}
          >
            Confirm
          </Button>
        </View>
      </Modal>
    </Portal>
  );
};

const getStyles = (theme) => StyleSheet.create({
  modalContainer: {
    backgroundColor: theme.colors.background,
    padding: 20,
    margin: 24,
    borderRadius: 16,
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontFamily: type.uiMedium,
    color: theme.colors.onSurface,
    marginBottom: 16,
    alignSelf: 'flex-start',
  },
});

export default DatePickerModal;