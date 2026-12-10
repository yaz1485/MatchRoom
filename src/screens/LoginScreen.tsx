import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors } from '../theme/colors';
import { User } from '../types';
import { supabase } from '../lib/supabase';

type Props = {
  onLogin: (user: User) => void;
};

type Errors = {
  name?: string;
  email?: string;
  password?: string;
  confirm?: string;
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const NETWORK_ERROR = 'Sin conexión. Revisa tu internet e intenta de nuevo.';

const isNetworkError = (message?: string) => {
  const m = message?.toLowerCase() ?? '';
  return m.includes('network') || m.includes('fetch');
};

const nameFromEmail = (email: string) => {
  const raw = email.split('@')[0] || 'Usuario';
  return raw
    .replace(/[._-]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
};

// Componente de Aves en Trazo Vectorial Minimalista
const AestheticBirds = () => {
  const bird1Y = useRef(new Animated.Value(0)).current;
  const bird1X = useRef(new Animated.Value(0)).current;
  const bird1Opacity = useRef(new Animated.Value(0)).current;

  const bird2Y = useRef(new Animated.Value(0)).current;
  const bird2X = useRef(new Animated.Value(0)).current;
  const bird2Opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.parallel([
        Animated.timing(bird1Y, { toValue: -40, duration: 3200, useNativeDriver: true }),
        Animated.timing(bird1X, { toValue: 30, duration: 3200, useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(bird1Opacity, { toValue: 0.7, duration: 800, useNativeDriver: true }),
          Animated.timing(bird1Opacity, { toValue: 0, duration: 2400, useNativeDriver: true }),
        ]),
      ])
    ).start();

    const timer = setTimeout(() => {
      Animated.loop(
        Animated.parallel([
          Animated.timing(bird2Y, { toValue: -50, duration: 3400, useNativeDriver: true }),
          Animated.timing(bird2X, { toValue: -25, duration: 3400, useNativeDriver: true }),
          Animated.sequence([
            Animated.timing(bird2Opacity, { toValue: 0.6, duration: 900, useNativeDriver: true }),
            Animated.timing(bird2Opacity, { toValue: 0, duration: 2500, useNativeDriver: true }),
          ]),
        ])
      ).start();
    }, 1200);

    return () => clearTimeout(timer);
  }, [bird1Y, bird1X, bird1Opacity, bird2Y, bird2X, bird2Opacity]);

  return (
    <View style={styles.birdsContainer} pointerEvents="none">
      {/* Silueta minimalista de ave tipo V */}
      <Animated.View
        style={[
          styles.minimalBird,
          {
            transform: [{ translateY: bird1Y }, { translateX: bird1X }, { scale: 0.8 }],
            opacity: bird1Opacity,
          },
        ]}>
        <View style={styles.wingLeft} />
        <View style={styles.wingRight} />
      </Animated.View>

      <Animated.View
        style={[
          styles.minimalBird,
          {
            transform: [{ translateY: bird2Y }, { translateX: bird2X }, { scale: 0.6 }],
            opacity: bird2Opacity,
          },
        ]}>
        <View style={styles.wingLeft} />
        <View style={styles.wingRight} />
      </Animated.View>
    </View>
  );
};

const LoginScreen = ({ onLogin }: Props) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);

  const [showRegisterSuccess, setShowRegisterSuccess] = useState(false);
  const [showLoginSuccess, setShowLoginSuccess] = useState(false);

  const checkScale = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (showRegisterSuccess) {
      checkScale.setValue(0);
      Animated.spring(checkScale, {
        toValue: 1,
        friction: 5,
        tension: 45,
        useNativeDriver: true,
      }).start();
    }
  }, [showRegisterSuccess, checkScale]);

  const isLogin = mode === 'login';

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setErrors({});
  };

  const validate = (): boolean => {
    const next: Errors = {};
    const trimmedEmail = email.trim();

    if (!isLogin && !name.trim()) {
      next.name = 'Ingresa tu nombre completo';
    }
    if (!trimmedEmail) {
      next.email = 'Ingresa tu correo electrónico';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      next.email = 'El correo no es válido';
    }
    if (!password) {
      next.password = 'Ingresa tu contraseña';
    } else if (password.length < 6) {
      next.password = 'Debe tener al menos 6 caracteres';
    }
    if (!isLogin && password && confirm !== password) {
      next.confirm = 'Las contraseñas no coinciden';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

const handleSubmit = async () => {
    if (!validate()) return;

    const trimmedEmail = email.trim().toLowerCase();
    const resolvedName = name.trim() || nameFromEmail(trimmedEmail);
    setLoading(true);

    try {
      if (isLogin) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });

        if (error) {
          setErrors({
            email: isNetworkError(error.message) ? NETWORK_ERROR : error.message,
          });
          return;
        }

        const u = data.user;
        if (!u) {
          setErrors({ email: 'No se pudo iniciar sesión.' });
          return;
        }

        setShowLoginSuccess(true);
        setTimeout(() => {
          setShowLoginSuccess(false);
          onLogin({
            id: u.id,
            name: (u.user_metadata?.nombre as string) ?? nameFromEmail(trimmedEmail),
            email: u.email ?? trimmedEmail,
          });
        }, 1500);
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: { data: { nombre: resolvedName } },
        });

        if (error) {
          setErrors({
            email: isNetworkError(error.message) ? NETWORK_ERROR : error.message,
          });
          return;
        }

        // Supabase puede responder sin error aunque el correo ya exista
        if (!data.user || data.user.identities?.length === 0) {
          setErrors({
            email: 'No se pudo crear la cuenta. Es posible que el correo ya esté registrado.',
          });
          return;
        }

        if (data.user) {
          try {
            await supabase.from('usuario').upsert(
              [
                {
                  id_usuario: data.user.id,
                  nombre: resolvedName,
                  correo: trimmedEmail,
                  estado: 'activo',
                },
              ],
              { onConflict: 'id_usuario' }
            );
          } catch {
            // Si no hay red al guardar en tabla usuario, continuamos sin bloquear el registro
          }

          setShowRegisterSuccess(true);
        }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error inesperado';
      setErrors({ email: isNetworkError(msg) ? NETWORK_ERROR : msg });
    } finally {
      setLoading(false);
    }
  };

  const handleCloseRegisterSuccess = () => {
    setShowRegisterSuccess(false);
    setConfirm('');
    setName('');
    switchMode('login');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topCircle} pointerEvents="none" />
      <View style={styles.bottomCircle} pointerEvents="none" />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          
          <View style={styles.logoContainer}>
            <AestheticBirds />
            <Image
              source={require('../assest/logo.png')}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </View>

          <View style={styles.titleContainer}>
            <Text style={styles.welcomeTitle}>Bienvenido</Text>
            <Text style={styles.welcomeSubtitle}>
              Encuentra a la persona ideal para compartir casa
            </Text>
          </View>

          <View style={styles.switchRow}>
            <TouchableOpacity
              style={[styles.switchBtn, isLogin && styles.switchBtnActive]}
              onPress={() => switchMode('login')}>
              <Text style={[styles.switchText, isLogin && styles.switchTextActive]}>
                Iniciar sesión
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.switchBtn, !isLogin && styles.switchBtnActive]}
              onPress={() => switchMode('register')}>
              <Text style={[styles.switchText, !isLogin && styles.switchTextActive]}>
                Registrarse
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.formContainer}>
            {!isLogin && (
              <>
                <Text style={styles.label}>Nombre completo</Text>
                <TextInput
                  style={[styles.input, errors.name && styles.inputError]}
                  placeholder="Tu nombre completo"
                  placeholderTextColor={colors.muted}
                  value={name}
                  onChangeText={setName}
                />
                {errors.name && <Text style={styles.error}>{errors.name}</Text>}
              </>
            )}

            <Text style={styles.label}>Correo electrónico</Text>
            <TextInput
              style={[styles.input, errors.email && styles.inputError]}
              placeholder="correo@ejemplo.com"
              placeholderTextColor={colors.muted}
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
            {errors.email && <Text style={styles.error}>{errors.email}</Text>}

            <Text style={styles.label}>Contraseña</Text>
            <TextInput
              style={[styles.input, errors.password && styles.inputError]}
              placeholder="••••••••"
              placeholderTextColor={colors.muted}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
            {errors.password && <Text style={styles.error}>{errors.password}</Text>}

            {!isLogin && (
              <>
                <Text style={styles.label}>Confirmar contraseña</Text>
                <TextInput
                  style={[styles.input, errors.confirm && styles.inputError]}
                  placeholder="••••••••"
                  placeholderTextColor={colors.muted}
                  secureTextEntry
                  value={confirm}
                  onChangeText={setConfirm}
                />
                {errors.confirm && <Text style={styles.error}>{errors.confirm}</Text>}
              </>
            )}

            <TouchableOpacity
              style={[styles.mainButton, loading && styles.mainButtonDisabled]}
              onPress={handleSubmit}
              disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.mainButtonText}>
                  {isLogin ? 'Entrar →' : 'Crear cuenta →'}
                </Text>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>
              {isLogin ? '¿No tienes cuenta? ' : '¿Ya tienes cuenta? '}
            </Text>
            <TouchableOpacity onPress={() => switchMode(isLogin ? 'register' : 'login')}>
              <Text style={styles.footerLink}>
                {isLogin ? 'Regístrate' : 'Inicia sesión'}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modal 1: Palomita Aesthetic */}
      <Modal visible={showRegisterSuccess} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Animated.View style={[styles.checkCircle, { transform: [{ scale: checkScale }] }]}>
              {/* Trazo vectorial tipo Check */}
              <View style={styles.checkMarkIcon}>
                <View style={styles.checkLineShort} />
                <View style={styles.checkLineLong} />
              </View>
            </Animated.View>
            <Text style={styles.modalTitle}>¡Registro Exitoso!</Text>
            <Text style={styles.modalSubtitle}>
              Tu cuenta ha sido creada. Pulsa el botón para iniciar sesión.
            </Text>
            <TouchableOpacity style={styles.modalButton} onPress={handleCloseRegisterSuccess}>
              <Text style={styles.modalButtonText}>Iniciar Sesión</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal 2: Destello Aesthetic de Login */}
      <Modal visible={showLoginSuccess} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.sparkleCircle}>
              <Text style={{ color: colors.primary, fontSize: 24, fontWeight: '300' }}>✦</Text>
            </View>
            <Text style={styles.modalTitle}>¡Bienvenido!</Text>
            <Text style={styles.modalSubtitle}>Iniciando sesión en RoomieMatch...</Text>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAFC', position: 'relative' },
  flex: { flex: 1 },
  scroll: { paddingHorizontal: 24, paddingTop: 10, paddingBottom: 40, alignItems: 'center' },
  topCircle: {
    position: 'absolute',
    top: -40,
    left: -40,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(224, 109, 67, 0.10)',
  },
  bottomCircle: {
    position: 'absolute',
    bottom: -50,
    right: -40,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(224, 109, 67, 0.12)',
  },
  logoContainer: {
    width: '100%',
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    marginBottom: 5,
    position: 'relative',
  },
  logoImage: { width: 240, height: 130 },
  birdsContainer: { position: 'absolute', top: 10, alignItems: 'center', justifyContent: 'center', zIndex: 10 },
  
  // Aves vectoriales en V minimalista
  minimalBird: {
    flexDirection: 'row',
    position: 'absolute',
    width: 20,
    height: 10,
  },
  wingLeft: {
    width: 10,
    height: 2,
    backgroundColor: colors.primary,
    borderRadius: 1,
    transform: [{ rotate: '-30deg' }],
  },
  wingRight: {
    width: 10,
    height: 2,
    backgroundColor: colors.primary,
    borderRadius: 1,
    transform: [{ rotate: '30deg' }],
  },

  titleContainer: { width: '100%', marginBottom: 20 },
  welcomeTitle: { fontSize: 26, fontWeight: 'bold', color: '#1C1C1E', marginBottom: 4 },
  welcomeSubtitle: { fontSize: 14, color: '#8E8E93', lineHeight: 20 },
  switchRow: {
    flexDirection: 'row',
    backgroundColor: '#F2F2F7',
    borderRadius: 25,
    padding: 4,
    width: '100%',
    marginBottom: 20,
  },
  switchBtn: { flex: 1, paddingVertical: 12, borderRadius: 20, alignItems: 'center' },
  switchBtnActive: { backgroundColor: '#FFFFFF', elevation: 2 },
  switchText: { color: '#8E8E93', fontWeight: '600', fontSize: 14 },
  switchTextActive: { color: colors.primary, fontWeight: 'bold' },
  formContainer: { width: '100%' },
  label: { fontSize: 13, color: '#1C1C1E', fontWeight: '600', marginBottom: 6, marginTop: 10 },
  input: {
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    color: '#1C1C1E',
    backgroundColor: '#FFFFFF',
    elevation: 1,
  },
  inputError: { borderColor: colors.danger },
  error: { color: colors.danger, fontSize: 12, marginTop: 4 },
  mainButton: {
    backgroundColor: colors.primary,
    borderRadius: 25,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 24,
    elevation: 3,
  },
  mainButtonDisabled: { opacity: 0.7 },
  mainButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' },
  footerRow: { flexDirection: 'row', marginTop: 24 },
  footerText: { color: '#8E8E93', fontSize: 14 },
  footerLink: { color: colors.primary, fontWeight: 'bold', fontSize: 14 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '85%',
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 24,
    alignItems: 'center',
    elevation: 6,
  },
  checkCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  checkMarkIcon: {
    width: 24,
    height: 24,
    position: 'relative',
  },
  checkLineShort: {
    position: 'absolute',
    left: 2,
    bottom: 8,
    width: 8,
    height: 3,
    backgroundColor: '#2E7D32',
    borderRadius: 2,
    transform: [{ rotate: '45deg' }],
  },
  checkLineLong: {
    position: 'absolute',
    left: 7,
    bottom: 11,
    width: 16,
    height: 3,
    backgroundColor: '#2E7D32',
    borderRadius: 2,
    transform: [{ rotate: '-45deg' }],
  },
  sparkleCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FEECE6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#1C1C1E', marginTop: 6 },
  modalSubtitle: { fontSize: 14, color: '#8E8E93', textAlign: 'center', marginTop: 8, lineHeight: 20 },
  modalButton: { backgroundColor: colors.primary, borderRadius: 20, paddingVertical: 12, paddingHorizontal: 32, marginTop: 20 },
  modalButtonText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 15 },
});

export default LoginScreen;