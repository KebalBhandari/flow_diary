export default {
  expo: {
    name: "Flow Diary",
    slug: "Flow-Diary",
    version: "6.3.0",
    orientation: "portrait",
    icon: "./assets/logo.png",
    scheme: "np.com.kebalbhandari.mywallet",
    newArchEnabled: true,
    ios: {
      supportsTablet: true,
      infoPlist: {
        NSFaceIDUsageDescription: "Unlock Flow Diary with Face ID",
      },
    },
    android: {
      package: "np.com.kebalbhandari.mywallet",
      versionCode: 9,
      adaptiveIcon: {
        foregroundImage: "./assets/logo.png",
        backgroundColor: "#ffffffff",
      },
      allowBackup: true,
      permissions: ["POST_NOTIFICATIONS", "USE_BIOMETRIC", "CAMERA"],
      blockedPermissions: ["android.permission.SYSTEM_ALERT_WINDOW"],
    },
    web: {
      favicon: "./assets/logo.png",
    },
    extra: {
      eas: {
        projectId: "565185c7-77e8-4a68-94ce-e9420a9ba023",
      },
    },
    userInterfaceStyle: "automatic",
    plugins: [
      "@react-native-community/datetimepicker",
      "expo-font",
      "expo-sharing",
      "expo-status-bar",
      "./plugins/withR8",
      "./plugins/withAndroidLocal",
      "./plugins/withShortCxxPaths",
      "./plugins/withPrivateTextRecognition",
      ["expo-sqlite", { useSQLCipher: true }],
      [
        "expo-local-authentication",
        { faceIDPermission: "Unlock Flow Diary with Face ID" },
      ],
      [
        "expo-notifications",
        { color: "#3F6B4C" },
      ],
      "expo-secure-store",
      [
        "expo-image-picker",
        {
          photosPermission: "Choose a profile picture or a receipt photo",
          cameraPermission: "Take a photo of a receipt",
          microphonePermission: false,
        },
      ],
      [
        "react-native-android-widget",
        {
          fonts: [
            "./node_modules/@expo-google-fonts/dm-sans/400Regular/DMSans_400Regular.ttf",
            "./node_modules/@expo-google-fonts/dm-sans/500Medium/DMSans_500Medium.ttf",
            "./node_modules/@expo-google-fonts/dm-sans/600SemiBold/DMSans_600SemiBold.ttf",
            "./node_modules/@expo-google-fonts/dm-mono/500Medium/DMMono_500Medium.ttf",
            "./node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/MaterialCommunityIcons.ttf",
          ],
          widgets: [
            {
              name: "Balance",
              label: "Balance",
              description: "Your balance and this month's money in and out",
              minWidth: "110dp",
              minHeight: "56dp",
              targetCellWidth: 4,
              targetCellHeight: 2,
              maxResizeWidth: "520dp",
              maxResizeHeight: "220dp",
              resizeMode: "horizontal|vertical",
              previewImage: "./assets/widgets/balance-preview.png",
              updatePeriodMillis: 1800000,
            },
            {
              name: "QuickAdd",
              label: "Quick add",
              description: "Record an expense, income or transfer in one tap",
              minWidth: "110dp",
              minHeight: "56dp",
              targetCellWidth: 4,
              targetCellHeight: 1,
              resizeMode: "horizontal",
              previewImage: "./assets/widgets/quickadd-preview.png",
            },
          ],
        },
      ],
      [
        "expo-splash-screen",
        {
          image: "./assets/splash-light.png",
          imageWidth: 120,
          resizeMode: "contain",
          backgroundColor: "#F6F7F5",
          dark: {
            image: "./assets/splash-dark.png",
            backgroundColor: "#121412",
          },
        },
      ],
    ],
  },
};
