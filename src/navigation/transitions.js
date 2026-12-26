import { Easing } from "react-native";

const emphasized = Easing.bezier(0.2, 0, 0, 1);

const spec = (duration) => ({
  animation: "timing",
  config: { duration, easing: emphasized },
});

const openClose = {
  open: spec(360),
  close: spec(280),
};

const morphInterpolator = ({ current, next, layouts }) => {
  const enter = current.progress;
  const leave = next ? next.progress : null;

  const cardStyle = {
    opacity: enter.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1] }),
    transform: [
      { translateX: enter.interpolate({ inputRange: [0, 1], outputRange: [layouts.screen.width * 0.08, 0] }) },
      { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) },
    ],
  };

  if (leave) {
    cardStyle.opacity = leave.interpolate({ inputRange: [0, 1], outputRange: [1, 0.4] });
    cardStyle.transform = [{ scale: leave.interpolate({ inputRange: [0, 1], outputRange: [1, 0.96] }) }];
  }

  return { cardStyle };
};

const sheetInterpolator = ({ current, next, layouts }) => {
  if (next) return morphInterpolator({ current, next, layouts });
  const p = current.progress;
  return {
    cardStyle: {
      opacity: p.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 1] }),
      transform: [
        { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [layouts.screen.height * 0.06, 0] }) },
        { scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
      ],
    },
  };
};

export const morphTransition = {
  cardStyleInterpolator: morphInterpolator,
  transitionSpec: openClose,
  gestureEnabled: true,
  gestureDirection: "horizontal",
  cardOverlayEnabled: false,
};

export const sheetTransition = {
  cardStyleInterpolator: sheetInterpolator,
  transitionSpec: openClose,
  gestureEnabled: true,
  gestureDirection: "vertical",
  cardOverlayEnabled: false,
};
