import { memo, useEffect } from "react";
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

export const FRAME = 92;
export const FRAME_AVATAR = 68;
const OUTLINE = "M46 4 H60 A28 28 0 0 1 88 32 V60 A28 28 0 0 1 60 88 H32 A28 28 0 0 1 4 60 V32 A28 28 0 0 1 32 4 Z";
const OUTLINE_LENGTH = 288;
const AnimatedPath = Animated.createAnimatedComponent(Path);

export const Outline = memo(({ progress, color, track }) => {
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.value = withTiming(progress, { duration: 200, easing: Easing.out(Easing.quad) });
  }, [progress]);
  const line = useAnimatedProps(() => ({ strokeDashoffset: OUTLINE_LENGTH * (1 - fill.value), strokeOpacity: fill.value > 0.005 ? 1 : 0 }));
  return (
    <Svg width={FRAME} height={FRAME}>
      <Path d={OUTLINE} stroke={track} strokeWidth={3} fill="none" />
      <AnimatedPath d={OUTLINE} stroke={color} strokeWidth={3} strokeLinecap="round" fill="none" strokeDasharray={`${OUTLINE_LENGTH} ${OUTLINE_LENGTH}`} animatedProps={line} />
    </Svg>
  );
});
