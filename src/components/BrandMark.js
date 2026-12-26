import { useId } from "react";
import { Text } from "react-native";
import Svg, { Defs, Mask, Path, Rect, Circle } from "react-native-svg";

export const BrandMark = ({ size = 120, color = "#3F6B4C" }) => {
  const id = `mark${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024">
      <Defs>
        <Mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">
          <Path fill="#fff" d="M150 282 L668 124 Q725 108 725 168 L725 287 Z" />
          <Rect fill="#fff" x="115" y="287" width="840" height="618" rx="56" />
          <Rect fill="#000" x="-120" y="467" width="465" height="113" rx="56" />
          <Rect fill="#000" x="-120" y="688" width="620" height="109" rx="54" />
          <Rect fill="#000" x="0" y="760" width="300" height="200" />
          <Path fill="#000" d="M310 287 L732 241 L732 287 Z" />
          <Rect fill="#000" x="748" y="440" width="300" height="40" rx="20" />
          <Rect fill="#000" x="815" y="716" width="240" height="41" rx="20" />
          <Rect fill="#fff" x="0" y="580" width="420" height="108" rx="54" />
          <Rect fill="#fff" x="232" y="797" width="320" height="108" rx="54" />
          <Rect fill="#fff" x="683" y="478" width="341" height="238" rx="40" />
          <Path fill="#000" d="M760 517 H990 V678 H760 A80 80 0 0 1 760 517 Z" />
          <Circle fill="#fff" cx="762" cy="598" r="34" />
        </Mask>
      </Defs>
      <Rect width="1024" height="1024" fill={color} mask={`url(#${id})`} />
    </Svg>
  );
};

export const BrandName = ({ size = 20, color, accent, style }) => (
  <Text style={[{ fontFamily: "DMSerifDisplay_400Regular", fontSize: size, lineHeight: Math.round(size * 1.4), color }, style]}>
    <Text style={{ fontFamily: "DMSerifDisplay_400Regular_Italic", color: accent }}>Flow</Text> Diary
  </Text>
);

export default BrandMark;
