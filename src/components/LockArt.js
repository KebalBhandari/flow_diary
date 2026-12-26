import Animated, { Easing, interpolate, Extrapolation, useAnimatedProps } from "react-native-reanimated";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";

const emphasizedFn = Easing.bezierFn(0.2, 0, 0, 1);
const R = 46;
const RING = 2 * Math.PI * R;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedRect = Animated.createAnimatedComponent(Rect);
const AnimatedG = Animated.createAnimatedComponent(G);
const AnimatedPath = Animated.createAnimatedComponent(Path);
const CHECK = "M45 61 L55 71 L76 50";
const CHECK_LEN = 46;

export const LockArt = ({ ring: ringValue, lift: liftValue, done, c, size = 120, marks = 0 }) => {
  const ring = useAnimatedProps(() => {
    const closing = interpolate(done.value, [0, 0.35], [0, 1], Extrapolation.CLAMP);
    return { strokeDashoffset: RING * (1 - ringValue.value) * (1 - closing) };
  });
  const shackle = useAnimatedProps(() => {
    const shut = interpolate(done.value, [0, 0.2], [1, 0], Extrapolation.CLAMP);
    const lift = liftValue.value * 8 * shut;
    return {
      d: `M50 56 V${48 - lift} a10 10 0 0 1 20 0 V${56 - lift * 0.4}`,
      strokeOpacity: interpolate(done.value, [0.15, 0.35], [1, 0], Extrapolation.CLAMP),
    };
  });
  const body = useAnimatedProps(() => {
    const t = emphasizedFn(interpolate(done.value, [0.2, 0.6], [0, 1], Extrapolation.CLAMP));
    const w = 32 + (68 - 32) * t;
    const h = 26 + (68 - 26) * t;
    return { x: 60 - w / 2, y: 67 - h / 2 + (60 - 67) * t, width: w, height: h, rx: 7 + (34 - 7) * t };
  });
  const keyhole = useAnimatedProps(() => ({ opacity: interpolate(done.value, [0.1, 0.25], [1, 0], Extrapolation.CLAMP) }));
  const check = useAnimatedProps(() => ({
    strokeDashoffset: CHECK_LEN * (1 - interpolate(done.value, [0.55, 1], [0, 1], Extrapolation.CLAMP)),
  }));
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <Circle cx={60} cy={60} r={R} stroke={c.surfaceVariant} strokeWidth={6} fill="none" />
      <AnimatedCircle
        cx={60}
        cy={60}
        r={R}
        stroke={c.primary}
        strokeWidth={6}
        strokeLinecap="round"
        fill="none"
        strokeDasharray={`${RING} ${RING}`}
        animatedProps={ring}
        transform="rotate(-90 60 60)"
      />
      {Array.from({ length: marks }).map((_, i) => {
        const a = (-90 + (i / marks) * 360) * (Math.PI / 180);
        return <Circle key={i} cx={60 + R * Math.cos(a)} cy={60 + R * Math.sin(a)} r={2} fill={c.surface} />;
      })}
      <AnimatedPath stroke={c.onSurface} strokeWidth={4} strokeLinecap="round" fill="none" animatedProps={shackle} />
      <AnimatedRect fill={c.primary} animatedProps={body} />
      <AnimatedG animatedProps={keyhole}>
        <Circle cx={60} cy={65} r={3.2} fill={c.onPrimary} />
        <Rect x={58.6} y={66} width={2.8} height={7} rx={1.4} fill={c.onPrimary} />
      </AnimatedG>
      <AnimatedPath
        d={CHECK}
        stroke={c.onPrimary}
        strokeWidth={5}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        strokeDasharray={`${CHECK_LEN} ${CHECK_LEN}`}
        animatedProps={check}
      />
    </Svg>
  );
};

export default LockArt;
