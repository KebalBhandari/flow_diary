import { View, StyleSheet } from "react-native";
import { Icon } from "react-native-paper";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { runOnJS, useAnimatedReaction, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useEffect } from "react";

const indexMap = (keys) => Object.fromEntries(keys.map((k, i) => [k, i]));

const moveTo = (places, key, to) => {
  "worklet";
  const from = places[key];
  const next = {};
  for (const k in places) {
    const at = places[k];
    next[k] = k === key ? to : from < to && at > from && at <= to ? at - 1 : from > to && at >= to && at < from ? at + 1 : at;
  }
  return next;
};

const toKeys = (places) => Object.keys(places).sort((a, b) => places[a] - places[b]);

const Item = ({ id, label, index, places, count, height, onDrop, color, lifted, children }) => {
  const top = useSharedValue(index * height);
  const start = useSharedValue(0);
  const active = useSharedValue(false);

  useAnimatedReaction(
    () => places.value[id] * height,
    (to, from) => {
      if (to !== from && !active.value) top.value = withTiming(to, { duration: 180 });
    },
  );

  const drop = (map) => onDrop(toKeys(map));
  const pan = Gesture.Pan()
    .minDistance(0)
    .onStart(() => {
      active.value = true;
      start.value = top.value;
    })
    .onUpdate((e) => {
      top.value = Math.min((count - 1) * height, Math.max(0, start.value + e.translationY));
      const to = Math.round(top.value / height);
      if (to !== places.value[id]) places.value = moveTo(places.value, id, to);
    })
    .onFinalize(() => {
      if (!active.value) return;
      active.value = false;
      top.value = withTiming(places.value[id] * height, { duration: 180 });
      runOnJS(drop)(places.value);
    });

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: top.value }],
    zIndex: active.value ? 1 : 0,
    backgroundColor: active.value ? lifted : "transparent",
  }));

  const step = (by) => {
    const to = places.value[id] + by;
    if (to < 0 || to >= count) return;
    const next = moveTo(places.value, id, to);
    places.value = next;
    drop(next);
  };

  return (
    <Animated.View style={[styles.item, { height }, style]}>
      <GestureDetector gesture={pan}>
        <View
          style={styles.handle}
          collapsable={false}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={`Move ${label}`}
          accessibilityActions={[
            { name: "decrement", label: "Move up" },
            { name: "increment", label: "Move down" },
          ]}
          onAccessibilityAction={(e) => step(e.nativeEvent.actionName === "increment" ? 1 : -1)}
        >
          <Icon source="drag-horizontal-variant" size={22} color={color} />
        </View>
      </GestureDetector>
      <View style={styles.body}>{children}</View>
    </Animated.View>
  );
};

export const SortableList = ({ items, height, onOrder, renderItem, color, lifted }) => {
  const order = items.map((x) => x.key).join();
  const places = useSharedValue(indexMap(items.map((x) => x.key)));
  useEffect(() => {
    places.value = indexMap(order.split(","));
  }, [order, places]);

  const fixed = [...items].sort((a, b) => a.key.localeCompare(b.key));
  return (
    <View style={{ height: items.length * height }}>
      {fixed.map((x) => (
        <Item key={x.key} id={x.key} label={x.label} index={items.indexOf(x)} places={places} count={items.length} height={height} onDrop={onOrder} color={color} lifted={lifted}>
          {renderItem(x)}
        </Item>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  item: { position: "absolute", left: 0, right: 0, flexDirection: "row", alignItems: "center" },
  handle: { width: 48, alignSelf: "stretch", alignItems: "center", justifyContent: "center" },
  body: { flex: 1, minWidth: 0 },
});
