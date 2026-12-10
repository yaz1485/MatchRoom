import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors } from '../theme/colors';
import ProfileCard from '../components/ProfileCard';
import EditProfileScreen from './EditProfileScreen';
import { MatchRow, Profile, UsuarioConDetalle, User } from '../types';
import {
  getAcceptedMatches,
  getFeed,
  getIncomingRequests,
  getMyProfile,
  getOutgoingLikes,
  likeProfile,
  respondRequest,
  unlikeProfile,
} from '../services/roomies';

type Props = {
  user: User;
  onLogout: () => void;
};

// Componentes Vectoriales de Iconos Minimalistas para la Barra Inferior
const SearchIcon = ({ color }: { color: string }) => (
  <View style={styles.iconBox}>
    <View style={[styles.searchLens, { borderColor: color }]} />
    <View style={[styles.searchHandle, { backgroundColor: color }]} />
  </View>
);

const MatchIcon = ({ color }: { color: string }) => (
  <View style={styles.iconBox}>
    <View style={[styles.boltTop, { borderBottomColor: color }]} />
    <View style={[styles.boltBottom, { borderTopColor: color }]} />
  </View>
);

const ChatIcon = ({ color }: { color: string }) => (
  <View style={[styles.chatBubble, { borderColor: color }]}>
    <View style={[styles.chatDot, { backgroundColor: color }]} />
    <View style={[styles.chatDot, { backgroundColor: color }]} />
  </View>
);

const UserIcon = ({ color }: { color: string }) => (
  <View style={styles.iconBox}>
    <View style={[styles.userHead, { borderColor: color }]} />
    <View style={[styles.userBody, { borderColor: color }]} />
  </View>
);

const tabs = [
  { id: 'Descubrir', label: 'Descubrir', IconComponent: SearchIcon },
  { id: 'Matches', label: 'Matches', IconComponent: MatchIcon },
  { id: 'Mensajes', label: 'Mensajes', IconComponent: ChatIcon },
  { id: 'Perfil', label: 'Perfil', IconComponent: UserIcon },
] as const;

type Tab = (typeof tabs)[number]['id'];

const HomeScreen = ({ user, onLogout }: Props) => {
  const [activeTab, setActiveTab] = useState<Tab>('Descubrir');
  const [editing, setEditing] = useState(false);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [passedIds, setPassedIds] = useState<string[]>([]);
  const [incoming, setIncoming] = useState<MatchRow[]>([]);
  const [accepted, setAccepted] = useState<MatchRow[]>([]);
  const [myProfile, setMyProfile] = useState<UsuarioConDetalle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const results = await Promise.allSettled([
        getFeed(user.id),
        getOutgoingLikes(user.id),
        getIncomingRequests(user.id),
        getAcceptedMatches(user.id),
        getMyProfile(user.id),
      ]);
      const feedRes = results[0].status === 'fulfilled' ? results[0].value : [];
      if (results[0].status === 'rejected') {
        const detalle = results[0].reason?.message;
        setError(
          `No se pudieron cargar los perfiles.${detalle ? `\n${detalle}` : ''}`,
        );
      }
      const likesRes = results[1].status === 'fulfilled' ? results[1].value : [];
      const requestsRes = results[2].status === 'fulfilled' ? results[2].value : [];
      const matchesRes = results[3].status === 'fulfilled' ? results[3].value : [];
      const meRes = results[4].status === 'fulfilled' ? results[4].value : null;

      setProfiles(feedRes);
      setLikedIds(likesRes);
      setIncoming(requestsRes);
      setAccepted(matchesRes);
      setMyProfile(meRes);
    } catch (e) {
      console.error('Error general al cargar:', e);
      setProfiles([]);
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    load();
  }, [load]);

  const discover = useMemo(
    () => profiles.filter(p => !passedIds.includes(p.id)),
    [profiles, passedIds],
  );

 const toggleLike = async (id: string) => {
    const yaGusta = likedIds.includes(id);
    setLikedIds(prev =>
      yaGusta ? prev.filter(x => x !== id) : [...prev, id],
    );
    try {
      if (yaGusta) await unlikeProfile(user.id, id);
      else await likeProfile(user.id, id);
    } catch {
      // Mantiene el cambio visual local si no hay conexión a la BD
    }
  };

  const pass = (profile: Profile) => {
    setPassedIds(prev => [...prev, profile.id]);
    if (likedIds.includes(profile.id)) toggleLike(profile.id);
  };

  const message = (name: string) =>
    Alert.alert('Mensaje', `Abriendo chat con ${name}...`);

  const respond = async (idMatch: string, aceptar: boolean) => {
    try {
      await respondRequest(idMatch, aceptar);
      await load();
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Intenta de nuevo');
    }
  };

  const otherOf = (m: MatchRow) =>
    m.id_solicitante === user.id ? m.solicitado : m.solicitante;

  const empty = (text: string) => (
    <View style={styles.empty}>
      <Text style={styles.emptyText}>{text}</Text>
    </View>
  );

  const renderCard = (item: Profile) => (
    <ProfileCard
      profile={item}
      liked={likedIds.includes(item.id)}
      onToggleLike={() => toggleLike(item.id)}
      onPass={() => pass(item)}
      onMessage={() => message(item.name)}
    />
  );

  const renderContent = () => {
    if (loading) {
      return (
        <View style={styles.empty}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      );
    }

    if (error && activeTab === 'Descubrir') {
      return (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>{error}</Text>
          <TouchableOpacity style={styles.retry} onPress={load}>
            <Text style={styles.retryText}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (activeTab === 'Descubrir') {
      return (
        <FlatList
          data={discover}
          keyExtractor={item => item.id}
          renderItem={({ item }) => renderCard(item)}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={empty('No hay más perfiles por ahora.')}
        />
      );
    }

    if (activeTab === 'Matches') {
      return (
        <ScrollView
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}>
          <Text style={styles.sectionTitle}>Solicitudes recibidas</Text>
          {incoming.length === 0
            ? empty('No tienes solicitudes pendientes.')
            : incoming.map(m => {
                const otro = otherOf(m);
                return (
                  <View key={m.id_match} style={styles.requestCard}>
                    <View style={styles.requestHeader}>
                      <View style={styles.avatarMiniBadge}>
                        <Text style={styles.avatarMiniText}>
                          {(otro?.nombre ?? 'U').charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={styles.requestName}>
                          {otro?.nombre ?? 'Usuario'}
                        </Text>
                        <Text style={styles.requestText}>quiere conectar contigo</Text>
                      </View>
                    </View>
                    <View style={styles.requestActions}>
                      <TouchableOpacity
                        style={[styles.reqBtn, styles.reqReject]}
                        onPress={() => respond(m.id_match, false)}>
                        <Text style={styles.reqRejectText}>Rechazar</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.reqBtn, styles.reqAccept]}
                        onPress={() => respond(m.id_match, true)}>
                        <Text style={styles.reqAcceptText}>Aceptar</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}

          <Text style={styles.sectionTitle}>Mis matches</Text>
          {accepted.length === 0
            ? empty('Aún no tienes matches aceptados.')
            : accepted.map(m => {
                const otro = otherOf(m);
                return (
                  <View key={m.id_match} style={styles.matchCard}>
                    <View style={[styles.miniAvatar, { backgroundColor: '#34C759' }]}>
                      <Text style={styles.miniAvatarText}>
                        {(otro?.nombre ?? 'U').charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.conversationInfo}>
                      <Text style={styles.conversationName}>
                        {otro?.nombre ?? 'Usuario'}
                      </Text>
                      <Text style={styles.conversationText}>
                        {otro?.correo ?? 'Roomie compatible'}
                      </Text>
                    </View>
                  </View>
                );
              })}
        </ScrollView>
      );
    }

    if (activeTab === 'Mensajes') {
      return (
        <FlatList
          data={accepted}
          keyExtractor={item => item.id_match}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
  <View style={styles.empty}>
    <Text style={styles.emptyText}>No hay más perfiles por ahora.</Text>
    <TouchableOpacity
      style={styles.retry}
      onPress={() => setPassedIds([])}>
      <Text style={styles.retryText}>Ver perfiles de nuevo</Text>
    </TouchableOpacity>
  </View>
}
          renderItem={({ item }) => {
            const otro = otherOf(item);
            return (
              <TouchableOpacity
                style={styles.conversation}
                onPress={() => message(otro?.nombre ?? 'Roomie')}>
                <View style={[styles.miniAvatar, { backgroundColor: colors.primary }]}>
                  <Text style={styles.miniAvatarText}>
                    {(otro?.nombre ?? 'U').charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.conversationInfo}>
                  <Text style={styles.conversationName}>
                    {otro?.nombre ?? 'Usuario'}
                  </Text>
                  <Text style={styles.conversationText}>
                    Toca para iniciar la conversación
                  </Text>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      );
    }

    const perfil = myProfile?.perfil_estilo_vida;
    const perfilData = Array.isArray(perfil) ? perfil[0] : perfil;
    return (
      <ScrollView contentContainerStyle={styles.profileContent}>
        <View style={styles.profileAvatar}>
          <Text style={styles.profileAvatarText}>
            {(user.name || 'U').charAt(0).toUpperCase()}
          </Text>
        </View>
        <Text style={styles.profileName}>{user.name}</Text>
        <Text style={styles.profileEmail}>{user.email}</Text>
        {myProfile?.edad ? (
          <Text style={styles.profileEmail}>{myProfile.edad} años</Text>
        ) : null}
        {perfilData?.descripcion_libre ? (
          <Text style={styles.profileBio}>{perfilData.descripcion_libre}</Text>
        ) : null}

        <TouchableOpacity
          style={styles.editButton}
          onPress={() => setEditing(true)}>
          <Text style={styles.editButtonText}>
            {perfilData ? 'Editar mi perfil' : 'Completar mi perfil'}
          </Text>
        </TouchableOpacity>

        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{likedIds.length}</Text>
            <Text style={styles.statLabel}>Me gusta</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{accepted.length}</Text>
            <Text style={styles.statLabel}>Matches</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.logoutButton} onPress={onLogout}>
          <Text style={styles.logoutButtonText}>Cerrar sesión</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  };

  if (editing) {
    return (
      <EditProfileScreen
        user={user}
        onClose={() => setEditing(false)}
        onSaved={() => {
          setEditing(false);
          load();
        }}
      />
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <View>
          <Text style={styles.hello}>Hola, {user.name}</Text>
          <Text style={styles.title}>
            {activeTab === 'Descubrir' ? 'Perfiles para ti' : activeTab}
          </Text>
        </View>
        <TouchableOpacity style={styles.logout} onPress={onLogout}>
          <Text style={styles.logoutText}>Salir</Text>
        </TouchableOpacity>
      </View>

      {renderContent()}

      {/* TabBar Minimalista con Iconos Vectoriales */}
      <View style={styles.tabBar}>
        {tabs.map(t => {
          const active = t.id === activeTab;
          const iconColor = active ? colors.primary : '#8E8E93';
          const showBadge = t.id === 'Matches' && incoming.length > 0;

          return (
            <TouchableOpacity
              key={t.id}
              style={[styles.tabItem, active && styles.tabItemActive]}
              onPress={() => setActiveTab(t.id)}>
              <View style={styles.iconWrapper}>
                <t.IconComponent color={iconColor} />
                {showBadge && <View style={styles.badgeDot} />}
              </View>
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
  },
  hello: { fontSize: 13, color: colors.muted },
  title: { fontSize: 24, fontWeight: 'bold', color: colors.text },
  logout: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: '#FEECE6',
  },
  logoutText: { color: colors.primary, fontWeight: 'bold' },
  list: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16, flexGrow: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  emptyText: { color: colors.muted, fontSize: 14, textAlign: 'center' },
  retry: {
    marginTop: 16,
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 10,
    backgroundColor: colors.primary,
  },
  retryText: { color: '#FFF', fontWeight: 'bold' },
  sectionTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: colors.text,
    marginTop: 12,
    marginBottom: 8,
  },
  requestCard: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    elevation: 2,
  },
  requestHeader: { flexDirection: 'row', alignItems: 'center' },
  avatarMiniBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarMiniText: { color: '#FFF', fontWeight: 'bold', fontSize: 16 },
  requestName: { fontSize: 16, fontWeight: 'bold', color: colors.text },
  requestText: { fontSize: 13, color: colors.muted, marginTop: 2 },
  requestActions: { flexDirection: 'row', marginTop: 14 },
  reqBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  reqReject: {
    backgroundColor: '#F2F2F7',
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  reqRejectText: { color: '#8E8E93', fontWeight: 'bold' },
  reqAccept: { backgroundColor: colors.primary },
  reqAcceptText: { color: '#FFF', fontWeight: 'bold' },
  matchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    elevation: 1,
  },
  conversation: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    elevation: 1,
  },
  miniAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniAvatarText: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
  conversationInfo: { marginLeft: 12, flex: 1 },
  conversationName: { fontSize: 15, fontWeight: 'bold', color: colors.text },
  conversationText: { fontSize: 13, color: colors.muted, marginTop: 2 },
  profileContent: { alignItems: 'center', padding: 24, flexGrow: 1 },
  profileAvatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  profileAvatarText: { color: '#FFF', fontSize: 40, fontWeight: 'bold' },
  profileName: { fontSize: 22, fontWeight: 'bold', color: colors.text, marginTop: 16 },
  profileEmail: { fontSize: 14, color: colors.muted, marginTop: 4 },
  profileBio: { fontSize: 14, color: colors.text, marginTop: 12, textAlign: 'center', lineHeight: 20 },
  editButton: {
    marginTop: 20,
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
  },
  editButtonText: { color: '#FFF', fontWeight: 'bold', fontSize: 15 },
  statsRow: { flexDirection: 'row', marginTop: 28 },
  stat: {
    alignItems: 'center',
    paddingHorizontal: 28,
    paddingVertical: 16,
    backgroundColor: colors.card,
    borderRadius: 16,
    marginHorizontal: 8,
    minWidth: 110,
    elevation: 2,
  },
  statValue: { fontSize: 20, fontWeight: 'bold', color: colors.primary },
  statLabel: { fontSize: 13, color: colors.muted, marginTop: 4 },
  logoutButton: {
    marginTop: 32,
    paddingVertical: 14,
    paddingHorizontal: 36,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FF3B30',
  },
  logoutButtonText: { color: '#FF3B30', fontWeight: 'bold', fontSize: 15 },
  
  // Iconos Vectoriales
  iconBox: {
    width: 22,
    height: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchLens: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    position: 'absolute',
    top: 2,
    left: 2,
  },
  searchHandle: {
    width: 2,
    height: 7,
    position: 'absolute',
    bottom: 2,
    right: 3,
    transform: [{ rotate: '-45deg' }],
  },
  boltTop: {
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderBottomWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    transform: [{ rotate: '15deg' }],
  },
  boltBottom: {
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderTopWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    transform: [{ rotate: '15deg' }],
    marginTop: -3,
  },
  chatBubble: {
    width: 20,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  chatDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
  },
  userHead: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
    marginBottom: 1,
  },
  userBody: {
    width: 16,
    height: 7,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderWidth: 2,
    borderBottomWidth: 0,
  },

  // Estilos TabBar
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E5EA',
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    borderRadius: 16,
  },
  tabItemActive: {
    backgroundColor: '#FEECE6',
  },
  iconWrapper: {
    position: 'relative',
    marginBottom: 3,
  },
  badgeDot: {
    position: 'absolute',
    top: -2,
    right: -4,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#FF3B30',
  },
  tabText: { fontSize: 11, color: colors.muted, fontWeight: '500' },
  tabTextActive: { color: colors.primary, fontWeight: 'bold' },
});

export default HomeScreen;