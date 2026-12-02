import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg from "react-native-svg";

import type { Episode, Show } from "@/lib/podcasts";

import { Shapes, artFor } from "./cover";
import { Tap, TapCard } from "./motion";
import { Icon, T } from "./parts";
import { C, F, fontFor, hasTamil } from "./theme";
import { toast } from "./toast";

// Podcast pieces, after Apple Podcasts and Spotify: square artwork, numbered top shows, numbered top episodes, and
// shimmering placeholders while a list loads.

/** A show's square artwork, or a designed square in the same paperback style when it has none or it can't load. */
export function Artwork({
  show,
  size,
}: {
  show: Pick<Show, "title" | "image">;
  size: number;
}) {
  const [failed, setFailed] = useState(false);
  const art = artFor(show.title);
  const radius = Math.max(6, size * 0.08);
  if (show.image && !failed) {
    return (
      <Image
        source={{ uri: show.image }}
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: C.band,
        }}
        contentFit="cover"
        transition={150}
        onError={() => setFailed(true)}
        accessibilityIgnoresInvertColors
      />
    );
  }
  // The shape fills the square; the title sits on a band of the shape's colour at the foot, clear of it.
  const tamil = hasTamil(show.title);
  const band = size * 0.36;
  const longest = Math.max(...show.title.split(/\s+/).map((w) => w.length));
  const fs = Math.min(
    size * 0.115,
    (size * 0.84) / (longest * (tamil ? 0.88 : 0.6)),
    (band * 0.8) / (2 * (tamil ? 1.32 : 1.05)),
  );
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: art.bg,
        overflow: "hidden",
      }}
      accessibilityIgnoresInvertColors
    >
      <Svg
        width={size}
        height={size - band * 0.5}
        viewBox="0 110 200 190"
        preserveAspectRatio="xMidYMid slice"
      >
        <Shapes {...art} />
      </Svg>
      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: band,
          backgroundColor: art.fg,
          paddingHorizontal: size * 0.08,
          justifyContent: "center",
        }}
      >
        <Text
          allowFontScaling={false}
          numberOfLines={2}
          style={{
            fontFamily: fontFor(F.cover, show.title),
            fontSize: fs,
            lineHeight: fs * (tamil ? 1.32 : 1.05),
            letterSpacing: tamil ? 0 : -0.02 * fs,
            color: art.bg,
          }}
        >
          {show.title}
        </Text>
      </View>
    </View>
  );
}

/** A soft block that shimmers while a list loads. */
export function Shimmer({
  width,
  height,
  radius = 12,
}: {
  width: number | `${number}%`;
  height: number;
  radius?: number;
}) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(
      withRepeat(
        withTiming(1, {
          duration: 1100,
          easing: Easing.inOut(Easing.sin),
          reduceMotion: ReduceMotion.System,
        }),
        -1,
        true,
      ),
    );
  }, [t]);
  const a = useAnimatedStyle(() => ({ opacity: 0.55 + t.get() * 0.45 }));
  return (
    <Animated.View
      style={[
        { width, height, borderRadius: radius, backgroundColor: C.band },
        a,
      ]}
    />
  );
}

/** A top show: its artwork with the rank under it, as Apple Podcasts numbers its charts. */
export function ShowTile({
  show,
  rank,
  size = 150,
}: {
  show: Show;
  rank?: number;
  size?: number;
}) {
  const router = useRouter();
  return (
    <Tap
      onPress={() => router.push(`/show/${show.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${rank ? `Number ${rank}, ` : ""}${show.title}, ${show.author}`}
      style={{ width: size }}
    >
      <Artwork show={show} size={size} />
      {rank ? (
        <T v="label" style={{ marginTop: 8, fontSize: 15 }}>
          {rank}
        </T>
      ) : null}
      <T v="metaM" numberOfLines={1} style={{ marginTop: rank ? 0 : 8 }}>
        {show.title}
      </T>
      <T v="meta" color={C.ink2} numberOfLines={1}>
        {show.author}
      </T>
    </Tap>
  );
}

function ago(at: number) {
  const h = Math.round((Date.now() - at) / 3600000);
  if (h < 24) return `${Math.max(1, h)}h ago`;
  const d = Math.round(h / 24);
  return d < 7
    ? `${d}d ago`
    : new Date(at).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
      });
}

/** A top episode: number, artwork, title, show, when and how long, and play. */
export function EpisodeRow({
  ep,
  rank,
  image,
}: {
  ep: Episode;
  rank?: number;
  image?: string;
}) {
  const router = useRouter();
  return (
    <TapCard
      onPress={() => router.push(`/show/${ep.showId}`)}
      accessibilityLabel={`${ep.title}, from ${ep.show}, ${ep.minutes} minutes`}
      scale={0.99}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        paddingVertical: 10,
      }}
    >
      <View
        pointerEvents="none"
        style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 14 }}
      >
        <Artwork
          show={{ title: ep.show, image: ep.image ?? image }}
          size={58}
        />
        {rank ? (
          <T
            v="label"
            color={C.ink2}
            style={{ width: 16, textAlign: "center" }}
          >
            {rank}
          </T>
        ) : null}
        <View style={{ flex: 1 }}>
          <T v="label" numberOfLines={2} style={{ fontSize: 15 }}>
            {ep.title}
          </T>
          <T v="meta" color={C.ink2} numberOfLines={1}>
            {`${ep.show} · ${ago(ep.date)} · ${ep.minutes} min`}
          </T>
        </View>
      </View>
      <Tap
        onPress={() =>
          toast(
            "Playing comes with the player, in a later update",
            undefined,
            "headphones",
          )
        }
        accessibilityRole="button"
        accessibilityLabel="Play"
        scale={0.9}
        style={{
          width: 38,
          height: 38,
          borderRadius: 19,
          backgroundColor: C.band,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name="play-arrow" size={22} filled />
      </Tap>
    </TapCard>
  );
}
