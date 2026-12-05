// Plain React in this file: it reads the episodes' and settings' stores while drawing.
'use no memo';

import { StyleSheet, View } from 'react-native';

import { autoDownload, autoRoomUsed, connection, useAutoStatus } from '@/lib/autoDownload';
import { sizeLabel } from '@/lib/downloads';
import { useEpisodes } from '@/lib/episodes';
import { following } from '@/lib/podcasts';
import { setSettings, useSettings } from '@/lib/settings';

import { openMenu } from './menu';
import { tick } from './motion';
import { Group, Row, T, Toggle } from './parts';
import { C, GUTTER } from './theme';

// New episodes (Downloads): the switch for episodes coming down by themselves, how many of each show, the room they
// may take and whether mobile data may be used, with what they take now and why nothing is coming, if nothing is.

const PER_SHOW = [1, 2, 3, 5];
const ROOMS = [512, 1024, 2048, 5120, 10240];
const roomLabel = (mb: number) => (mb >= 1024 ? `${mb / 1024} GB` : `${mb} MB`);

export function AutoEpisodes() {
  const s = useSettings();
  const { done } = useEpisodes();
  const st = useAutoStatus();
  const used = autoRoomUsed(done);
  const on = s.autoEpisodes;
  const change = (patch: Parameters<typeof setSettings>[0]) => {
    tick();
    setSettings(patch);
    setTimeout(() => void autoDownload(), 300);
  };
  const why =
    !on || st.running
      ? null
      : !following().length
        ? 'Follow a show and its new episodes come here.'
        : st.why === 'wifi'
          ? 'Waiting for Wi-Fi.'
          : st.why === 'offline'
            ? 'Waiting for a connection.'
            : st.why === 'room'
              ? 'The room you gave them is full. Heard episodes make way by themselves.'
              : st.why === 'phone'
                ? 'The phone is nearly full, so nothing more comes for now.'
                : null;

  return (
    <View style={{ marginTop: 28 }}>
      <T v="section" accessibilityRole="header" style={{ paddingHorizontal: GUTTER }}>
        New episodes
      </T>
      <T v="meta" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 2 }}>
        The newest of the shows you follow, on the phone before you want them. Each goes once you’ve heard it.
      </T>
      <Group style={{ marginTop: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingHorizontal: 16, gap: 12 }}>
          <View style={{ flex: 1 }}>
            <T v="bodyM">Download new episodes</T>
            {on ? (
              <T v="meta" color={C.ink2} style={{ marginTop: 1 }}>
                {st.running ? 'Bringing them down…' : used ? `${sizeLabel(used)} of ${roomLabel(s.autoRoomMB)} in use` : `None yet. Up to ${roomLabel(s.autoRoomMB)}`}
              </T>
            ) : null}
          </View>
          <Toggle value={on} onChange={(v) => change({ autoEpisodes: v })} label="Download new episodes" />
        </View>
        {on ? (
          <>
            <Row
              icon="podcasts"
              title="From each show"
              value={s.autoPerShow === 1 ? 'The newest' : `The newest ${s.autoPerShow}`}
              onPress={() =>
                openMenu(
                  'From each show',
                  PER_SHOW.map((n) => ({ icon: n === s.autoPerShow ? 'check' : 'podcasts', label: n === 1 ? 'The newest episode' : `The newest ${n} episodes`, onPress: () => change({ autoPerShow: n }) })),
                )
              }
            />
            <Row
              icon="sd-storage"
              title="Room for them"
              value={roomLabel(s.autoRoomMB)}
              onPress={() =>
                openMenu(
                  'Room for new episodes',
                  ROOMS.map((mb) => ({ icon: mb === s.autoRoomMB ? 'check' : 'sd-storage', label: `Up to ${roomLabel(mb)}`, onPress: () => change({ autoRoomMB: mb }) })),
                )
              }
            />
            <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingLeft: 16, gap: 14 }}>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 16, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: C.line }}>
                <View style={{ flex: 1 }}>
                  <T v="bodyM">Only on Wi-Fi</T>
                  <T v="meta" color={C.ink2} style={{ marginTop: 1 }}>
                    {s.autoWifiOnly ? 'Never on mobile data' : connection() === 'metered' ? 'Mobile data too, as now' : 'Mobile data too'}
                  </T>
                </View>
                <Toggle value={s.autoWifiOnly} onChange={(v) => change({ autoWifiOnly: v })} label="Only on Wi-Fi" />
              </View>
            </View>
          </>
        ) : null}
      </Group>
      {why ? (
        <T v="meta" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 10 }}>
          {why}
        </T>
      ) : null}
    </View>
  );
}
