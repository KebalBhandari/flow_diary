import { createNavigationContainerRef } from "@react-navigation/native";

export const navigationRef = createNavigationContainerRef();

export const navigateFromNotification = (screen, params) => {
  const go = () => navigationRef.navigate(screen, params);
  if (navigationRef.isReady()) go();
  else setTimeout(() => navigationRef.isReady() && go(), 800);
};
