import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors } from '../theme/colors';
import { Profile } from '../types';

type Props = {
  profile: Profile;
  liked?: boolean;
  onToggleLike: () => void;
  onPass: () => void;
  onMessage: () => void;
};

const compatColor = (value: number | null) => {
  if (value === null) return colors.muted;
  if (value >= 80) return colors.success;
  if (value >= 60) return colors.warning;
  return colors.danger;
};

const ProfileCard = ({
  profile,
  liked,
  onToggleLike,
  onPass,
  onMessage,
}: Props) => {
  const initials = profile.name
    .split(' ')
    .map(w => w[0])
    .join('')
    .slice(0, 2);
  const color = compatColor(profile.compatibility);

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={[styles.avatar, { backgroundColor: profile.color }]}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <View style={styles.info}>
          <Text style={styles.name}>
            {profile.age ? `${profile.name}, ${profile.age}` : profile.name}
          </Text>
          <Text style={styles.city}>{profile.city}</Text>
        </View>
        <View style={[styles.badge, { borderColor: color }]}>
          <Text style={[styles.badgeValue, { color }]}>
            {profile.compatibility === null
              ? '—'
              : `${profile.compatibility}%`}
          </Text>
          <Text style={styles.badgeLabel}>
            {profile.compatibility === null ? 'sin datos' : 'compatible'}
          </Text>
        </View>
      </View>

      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            { width: `${profile.compatibility ?? 0}%`, backgroundColor: color },
          ]}
        />
      </View>

      <Text style={styles.bio}>{profile.bio}</Text>

      <View style={styles.tagsRow}>
        {profile.tags.map(tag => (
          <View key={tag} style={styles.tag}>
            <Text style={styles.tagText}>{tag}</Text>
          </View>
        ))}
      </View>

      <View style={styles.rentBox}>
        <Text style={styles.rentTitle}>{profile.rentType}</Text>
        <Text style={styles.rentText}>Zona: {profile.rentZone}</Text>
        <Text style={styles.rentText}>Presupuesto: {profile.budget}</Text>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity style={[styles.btn, styles.btnPass]} onPress={onPass}>
          <Text style={styles.btnPassText}>Pasar</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.btn, styles.btnMsg]} onPress={onMessage}>
          <Text style={styles.btnMsgText}>Mensaje</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.btn, liked ? styles.btnLikeActive : styles.btnLike]}
          onPress={onToggleLike}>
          <Text style={liked ? styles.btnLikeActiveText : styles.btnLikeText}>
            {liked ? 'Te gusta' : 'Me gusta'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    elevation: 3,
  },
  topRow: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFF', fontSize: 20, fontWeight: 'bold' },
  info: { flex: 1, marginLeft: 12 },
  name: { fontSize: 17, fontWeight: 'bold', color: colors.text },
  city: { fontSize: 13, color: colors.muted, marginTop: 2 },
  badge: {
    borderWidth: 2,
    borderRadius: 12,
    paddingVertical: 4,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  badgeValue: { fontSize: 18, fontWeight: 'bold' },
  badgeLabel: { fontSize: 10, color: colors.muted },
  track: {
    height: 8,
    backgroundColor: colors.border,
    borderRadius: 4,
    marginTop: 14,
    overflow: 'hidden',
  },
  fill: { height: 8, borderRadius: 4 },
  bio: { fontSize: 14, color: colors.text, marginTop: 12, lineHeight: 20 },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 },
  tag: {
    backgroundColor: colors.primarySoft,
    borderRadius: 14,
    paddingVertical: 4,
    paddingHorizontal: 10,
    marginRight: 6,
    marginBottom: 6,
  },
  tagText: { fontSize: 12, color: colors.primaryDark, fontWeight: '600' },
  rentBox: {
    backgroundColor: colors.background,
    borderRadius: 10,
    padding: 12,
    marginTop: 8,
  },
  rentTitle: { fontSize: 14, fontWeight: 'bold', color: colors.primary, marginBottom: 4 },
  rentText: { fontSize: 13, color: colors.text, marginTop: 2 },
  actions: { flexDirection: 'row', marginTop: 14 },
  btn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  btnPass: { backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border },
  btnPassText: { color: colors.muted, fontWeight: '600' },
  btnMsg: { backgroundColor: colors.primarySoft },
  btnMsgText: { color: colors.primaryDark, fontWeight: '600' },
  btnLike: { backgroundColor: colors.primary },
  btnLikeText: { color: '#FFF', fontWeight: 'bold' },
  btnLikeActive: { backgroundColor: colors.success },
  btnLikeActiveText: { color: '#FFF', fontWeight: 'bold' },
});

export default ProfileCard;
