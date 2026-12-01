// Motion adapted from Uiverse.io by vinodjangid07 - https://uiverse.io/vinodjangid07/popular-owl-27
// MIT License, Copyright (c) vinodjangid07 (Vinod Jangid)
// The truck is replaced by the three Darija logos bobbing along a scrolling road.
import { useEffect, useRef } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, View } from 'react-native';

const LOGOS = [
  require('../assets/logo-1a-red.png'),
  require('../assets/logo-1b-blue.png'),
  require('../assets/logo-1c-green.png'),
];
const DASH_PERIOD = 40; // dash 20 + gap 20, so the loop is seamless
const native = Platform.OS !== 'web';

export function LogoLoader() {
  const bob = useRef(LOGOS.map(() => new Animated.Value(0))).current;
  const road = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loops = bob.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(v, { toValue: 1, duration: 500, easing: Easing.linear, useNativeDriver: native }),
          Animated.timing(v, { toValue: 0, duration: 500, easing: Easing.linear, useNativeDriver: native }),
        ]),
      ),
    );
    const timers = loops.map((loop, i) => setTimeout(() => loop.start(), i * 330));
    const roadLoop = Animated.loop(
      Animated.timing(road, { toValue: 1, duration: 700, easing: Easing.linear, useNativeDriver: native }),
    );
    roadLoop.start();
    return () => {
      timers.forEach(clearTimeout);
      loops.forEach((l) => l.stop());
      roadLoop.stop();
    };
  }, [bob, road]);

  return (
    <View style={styles.loader} accessibilityRole="progressbar" accessibilityLabel="Translating">
      <View style={styles.logos}>
        {LOGOS.map((src, i) => (
          <Animated.View
            key={i}
            style={{ transform: [{ translateY: bob[i].interpolate({ inputRange: [0, 1], outputRange: [0, 3] }) }] }}
          >
            <Image source={src} style={styles.logo} />
          </Animated.View>
        ))}
      </View>
      <View style={styles.road}>
        <Animated.View
          style={[
            styles.dashes,
            { transform: [{ translateX: road.interpolate({ inputRange: [0, 1], outputRange: [0, -DASH_PERIOD] }) }] },
          ]}
        >
          {Array.from({ length: 8 }, (_, i) => (
            <View key={i} style={styles.dash} />
          ))}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  loader: { width: 200, height: 64, alignSelf: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
  logos: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: 8 },
  logo: { width: 36, height: 36 },
  road: { height: 2, overflow: 'hidden', borderRadius: 3 },
  dashes: { flexDirection: 'row', width: DASH_PERIOD * 8 },
  dash: { width: 20, height: 2, marginRight: 20, backgroundColor: '#282828', borderRadius: 3 },
});
