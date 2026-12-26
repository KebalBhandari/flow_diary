import { createContext, useContext } from "react";
import { Dimensions, Platform, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const TABLET = 600;
const TWO_COLUMNS = 720;

export const PAGE_MAX = 1200;
export const SETTINGS_MAX = 1080;
export const COLUMN_MAX = 680;
export const FORM_MAX = 480;

export const PageCap = createContext(null);

export const useLayout = () => {
  const { width: windowWidth, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const width = windowWidth - insets.left - insets.right;
  const screen = Dimensions.get("screen");

  return {
    width,
    height,
    isTablet: width >= TABLET,
    isLandscape: width >= TABLET && width > height,
    twoColumns: width >= TWO_COLUMNS,
    device: Math.min(screen.width, screen.height) >= TABLET ? "tablet" : "phone",
  };
};

export const usePageWidth = () => {
  const { width } = useLayout();
  const cap = useContext(PageCap);
  return cap == null ? width : Math.min(width, cap);
};

export const useTwoColumns = () => usePageWidth() >= TWO_COLUMNS;

export const usePickerGutter = ({ pageSheet = false } = {}) => {
  const { width } = useLayout();
  if (pageSheet && Platform.OS === "ios") return { paddingHorizontal: 0 };
  return { paddingHorizontal: Math.max(0, (width - COLUMN_MAX) / 2) };
};

export const useDialogWidth = () => {
  const { isTablet } = useLayout();
  return isTablet ? { width: 440, marginHorizontal: 0, alignSelf: "center" } : null;
};

export const useTabletType = (styles) => {
  const { isTablet } = useLayout();
  if (!isTablet) return styles;
  const scaled = {};
  for (const [name, style] of Object.entries(styles)) {
    const next = { ...style };
    if (style.width == null) {
      if (style.fontSize <= 18) {
        next.fontSize = style.fontSize + 2;
        if (style.lineHeight) next.lineHeight = style.lineHeight + 3;
      }
      if (style.height >= 46 && style.height <= 52) next.height = 54;
    }
    scaled[name] = next;
  }
  return scaled;
};
