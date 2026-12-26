import React from "react";
import { TouchableOpacity, StyleSheet } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import useTheme from "../store/themeStore";

const BackButton = ({ navigation, style, iconColor, backgroundColor }) => {
    const { currentTheme: theme } = useTheme();

    return (
        <TouchableOpacity
            style={[
                styles.button,
                {
                    backgroundColor: backgroundColor || theme.colors.surface,
                    borderWidth: StyleSheet.hairlineWidth,
                    borderColor: theme.colors.outline,
                },
                style,
            ]}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
        >
            <MaterialCommunityIcons
                name="arrow-left"
                size={22}
                color={iconColor || theme.colors.onSurface}
            />
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    button: {
        width: 40,
        height: 40,
        borderRadius: 12,
        justifyContent: "center",
        alignItems: "center",
    },
});

export default BackButton;
