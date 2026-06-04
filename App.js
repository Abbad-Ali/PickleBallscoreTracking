import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, SafeAreaView, StatusBar, Alert, ActivityIndicator,
  Animated, Dimensions, Modal, FlatList, KeyboardAvoidingView, Platform
} from 'react-native';
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ── CONFIG — replace with your Supabase credentials ──────────────
const SUPABASE_URL = 'YOUR_SUPABASE_URL';
const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true },
});

const { width } = Dimensions.get('window');

// ── COLORS ────────────────────────────────────────────────────────
const C = {
  bg:       '#0D1117',
  card:     '#161B22',
  card2:    '#1C2330',
  border:   '#30363D',
  green:    '#2EA043',
  greenLt:  '#3FB950',
  red:      '#DA3633',
  yellow:   '#F0B429',
  blue:     '#388BFD',
  text:     '#E6EDF3',
  muted:    '#8B949E',
  white:    '#FFFFFF',
};

// ── ELO CALCULATION ───────────────────────────────────────────────
function calcElo(playerRating, opponentRating, won, K = 32) {
  const expected = 1 / (1 + Math.pow(10, (opponentRating - playerRating) / 400));
  const actual = won ? 1 : 0;
  return Math.round(K * (actual - expected));
}

// ─────────────────────────────────────────────────────────────────
// ROOT
// ─────────────────────────────────────────────────────────────────
export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  if (loading) return <SplashScreen />;
  return user ? <MainApp user={user} /> : <AuthScreen />;
}

// ─────────────────────────────────────────────────────────────────
// SPLASH
// ─────────────────────────────────────────────────────────────────
function SplashScreen() {
  return (
    <View style={[s.center, { flex: 1, backgroundColor: C.bg }]}>
      <Text style={{ fontSize: 48 }}>🏓</Text>
      <Text style={[s.title, { marginTop: 12 }]}>PickleRank</Text>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────
// AUTH
// ─────────────────────────────────────────────────────────────────
function AuthScreen() {
  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSignup() {
    if (!name.trim()) return setError('Enter your name');
    setLoading(true); setError('');
    const { data, error: e } = await supabase.auth.signUp({ email, password });
    if (e) { setError(e.message); setLoading(false); return; }
    // Create player row
    await supabase.from('players').insert({
      id: data.user.id, name: name.trim(), email, elo_rating: 1000,
      wins: 0, losses: 0, court: 'My Court',
    });
    setLoading(false);
  }

  async function handleLogin() {
    setLoading(true); setError('');
    const { error: e } = await supabase.auth.signInWithPassword({ email, password });
    if (e) { setError(e.message); }
    setLoading(false);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={[s.center, { flexGrow: 1, padding: 24 }]}>
          <Text style={{ fontSize: 56, marginBottom: 8 }}>🏓</Text>
          <Text style={[s.title, { fontSize: 32, marginBottom: 4 }]}>PickleRank</Text>
          <Text style={[s.muted, { marginBottom: 40 }]}>Court leaderboards. Verified matches.</Text>

          <View style={[s.card, { width: '100%', maxWidth: 360 }]}>
            {/* Toggle */}
            <View style={s.toggle}>
              {['login','signup'].map(m => (
                <TouchableOpacity key={m} style={[s.toggleBtn, mode===m && s.toggleActive]}
                  onPress={() => { setMode(m); setError(''); }}>
                  <Text style={[s.toggleTxt, mode===m && { color: C.white }]}>
                    {m === 'login' ? 'Log In' : 'Sign Up'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {mode === 'signup' && (
              <TextInput style={s.input} placeholder="Your name" placeholderTextColor={C.muted}
                value={name} onChangeText={setName} autoCapitalize="words" />
            )}
            <TextInput style={s.input} placeholder="Email" placeholderTextColor={C.muted}
              value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
            <TextInput style={s.input} placeholder="Password" placeholderTextColor={C.muted}
              value={password} onChangeText={setPassword} secureTextEntry />

            {!!error && <Text style={s.errorTxt}>{error}</Text>}

            <TouchableOpacity style={s.btnGreen} onPress={mode === 'login' ? handleLogin : handleSignup}
              disabled={loading}>
              {loading ? <ActivityIndicator color={C.white} />
                : <Text style={s.btnTxt}>{mode === 'login' ? 'Log In' : 'Create Account'}</Text>}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─────────────────────────────────────────────────────────────────
// MAIN APP (bottom tab nav)
// ─────────────────────────────────────────────────────────────────
function MainApp({ user }) {
  const [tab, setTab] = useState('leaderboard');
  const [player, setPlayer] = useState(null);

  useEffect(() => {
    supabase.from('players').select('*').eq('id', user.id).single()
      .then(({ data }) => setPlayer(data));
  }, [user]);

  const tabs = [
    { id: 'leaderboard', icon: '🏆', label: 'Ranks' },
    { id: 'start',       icon: '▶️',  label: 'Start' },
    { id: 'join',        icon: '🔑',  label: 'Join' },
    { id: 'profile',     icon: '👤',  label: 'Me' },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <View style={{ flex: 1 }}>
        {tab === 'leaderboard' && <LeaderboardScreen user={user} player={player} />}
        {tab === 'start'       && <StartMatchScreen  user={user} player={player} onDone={() => setTab('leaderboard')} />}
        {tab === 'join'        && <JoinMatchScreen   user={user} player={player} onDone={() => setTab('leaderboard')} />}
        {tab === 'profile'     && <ProfileScreen     user={user} player={player} />}
      </View>
      <View style={s.tabBar}>
        {tabs.map(t => (
          <TouchableOpacity key={t.id} style={s.tabItem} onPress={() => setTab(t.id)}>
            <Text style={{ fontSize: 20 }}>{t.icon}</Text>
            <Text style={[s.tabLabel, tab === t.id && { color: C.green }]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}

// ─────────────────────────────────────────────────────────────────
// LEADERBOARD
// ─────────────────────────────────────────────────────────────────
function LeaderboardScreen({ user, player }) {
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeMatches, setActiveMatches] = useState([]);

  async function load() {
    setLoading(true);
    const { data } = await supabase.from('players')
      .select('*').eq('status', 'ACTIVE')
      .gt('wins + losses', 0)  // only show players with matches
      .order('elo_rating', { ascending: false });
    setPlayers(data || []);

    // Load user's active/pending matches
    const { data: matches } = await supabase.from('matches')
      .select('*')
      .or(`team1_player1.eq.${user.id},team1_player2.eq.${user.id},team2_player1.eq.${user.id},team2_player2.eq.${user.id}`)
      .in('status', ['WAITING', 'ACTIVE', 'PENDING', 'DISPUTED']);
    setActiveMatches(matches || []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  const medals = ['🥇','🥈','🥉'];

  return (
    <View style={{ flex: 1 }}>
      <View style={s.header}>
        <Text style={s.headerTitle}>🏓 PickleRank</Text>
        <TouchableOpacity onPress={load}><Text style={{ color: C.green }}>↻ Refresh</Text></TouchableOpacity>
      </View>

      {activeMatches.length > 0 && (
        <View style={s.alertBanner}>
          <Text style={s.alertTxt}>⚡ You have {activeMatches.length} active match(es) — go to Profile to submit scores</Text>
        </View>
      )}

      {loading ? <View style={s.center}><ActivityIndicator color={C.green} size="large" /></View> : (
        <FlatList
          data={players}
          keyExtractor={p => p.id}
          contentContainerStyle={{ padding: 16 }}
          ListHeaderComponent={
            <Text style={[s.muted, { marginBottom: 12, fontSize: 12 }]}>
              {players.length} players ranked · {player?.court || 'My Court'}
            </Text>
          }
          renderItem={({ item, index }) => {
            const isMe = item.id === user.id;
            const winPct = item.wins + item.losses > 0
              ? Math.round(item.wins / (item.wins + item.losses) * 100) : 0;
            return (
              <View style={[s.playerRow, isMe && s.playerRowMe]}>
                <Text style={s.rankNum}>{index < 3 ? medals[index] : `#${index+1}`}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[s.playerName, isMe && { color: C.green }]}>
                    {item.name}{isMe ? ' (you)' : ''}
                  </Text>
                  <Text style={s.muted}>{item.wins}W · {item.losses}L · {winPct}%</Text>
                </View>
                <View style={s.eloBox}>
                  <Text style={s.eloNum}>{item.elo_rating}</Text>
                  <Text style={[s.muted, { fontSize: 10 }]}>ELO</Text>
                </View>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────
// START MATCH
// ─────────────────────────────────────────────────────────────────
function StartMatchScreen({ user, player, onDone }) {
  const [step, setStep] = useState(1); // 1=type, 2=players, 3=pins
  const [type, setType] = useState('');
  const [partner, setPartner] = useState(null);
  const [opp1, setOpp1] = useState(null);
  const [opp2, setOpp2] = useState(null);
  const [allPlayers, setAllPlayers] = useState([]);
  const [match, setMatch] = useState(null);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [selecting, setSelecting] = useState(null); // 'partner'|'opp1'|'opp2'

  useEffect(() => {
    supabase.from('players').select('id, name, elo_rating')
      .eq('status', 'ACTIVE').neq('id', user.id)
      .then(({ data }) => setAllPlayers(data || []));
  }, []);

  function genPin() { return String(Math.floor(1000 + Math.random() * 9000)); }

  async function createMatch() {
    setLoading(true);
    const pin1 = genPin(), pin2 = genPin();
    const row = {
      type,
      team1_player1: user.id,
      team1_player2: type === 'DOUBLES' ? partner?.id : null,
      team2_player1: type === 'SINGLES' ? null : opp1?.id,
      team2_player2: type === 'DOUBLES' ? opp2?.id : null,
      team1_pin: pin1,
      team2_pin: pin2,
      status: 'ACTIVE', // creator fills slots manually in MVP
    };
    const { data, error } = await supabase.from('matches').insert(row).select().single();
    if (error) { Alert.alert('Error', error.message); setLoading(false); return; }
    setMatch(data);
    setStep(3);
    setLoading(false);
  }

  const filtered = allPlayers.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) &&
    p.id !== partner?.id && p.id !== opp1?.id && p.id !== opp2?.id
  );

  if (step === 1) return (
    <View style={{ flex: 1, padding: 24 }}>
      <Text style={s.screenTitle}>Start a Match</Text>
      <Text style={[s.muted, { marginBottom: 32 }]}>What type of game?</Text>
      {['SINGLES','DOUBLES'].map(t => (
        <TouchableOpacity key={t} style={[s.bigBtn, type===t && s.bigBtnActive]}
          onPress={() => { setType(t); setStep(2); }}>
          <Text style={{ fontSize: 28 }}>{t === 'SINGLES' ? '🧍' : '👥'}</Text>
          <Text style={[s.bigBtnTxt, type===t && { color: C.green }]}>{t}</Text>
          <Text style={s.muted}>{t === 'SINGLES' ? '1 vs 1' : '2 vs 2'}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  if (step === 2) {
    const slots = type === 'DOUBLES'
      ? [
          { key: 'partner', label: 'Your Partner', val: partner },
          { key: 'opp1',    label: 'Opponent 1',   val: opp1 },
          { key: 'opp2',    label: 'Opponent 2',   val: opp2 },
        ]
      : [{ key: 'opp1', label: 'Opponent', val: opp1 }];

    const ready = type === 'SINGLES' ? !!opp1 : (!!partner && !!opp1 && !!opp2);

    return (
      <View style={{ flex: 1, padding: 24 }}>
        <TouchableOpacity onPress={() => setStep(1)} style={{ marginBottom: 16 }}>
          <Text style={{ color: C.green }}>← Back</Text>
        </TouchableOpacity>
        <Text style={s.screenTitle}>Select Players</Text>

        {slots.map(slot => (
          <TouchableOpacity key={slot.key} style={s.slotBtn}
            onPress={() => { setSelecting(slot.key); setSearch(''); }}>
            <Text style={s.muted}>{slot.label}</Text>
            <Text style={[s.playerName, { marginTop: 4 }]}>
              {slot.val ? slot.val.name : '+ Tap to select'}
            </Text>
          </TouchableOpacity>
        ))}

        <TouchableOpacity style={[s.btnGreen, !ready && s.btnDisabled, { marginTop: 24 }]}
          onPress={createMatch} disabled={!ready || loading}>
          {loading ? <ActivityIndicator color={C.white} />
            : <Text style={s.btnTxt}>Generate PINs & Start</Text>}
        </TouchableOpacity>

        {/* Player picker modal */}
        <Modal visible={!!selecting} animationType="slide" presentationStyle="pageSheet">
          <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
            <View style={{ padding: 16, borderBottomWidth: 1, borderColor: C.border }}>
              <Text style={[s.screenTitle, { marginBottom: 8 }]}>
                Select {selecting === 'partner' ? 'Partner' : 'Opponent'}
              </Text>
              <TextInput style={s.input} placeholder="Search players..."
                placeholderTextColor={C.muted} value={search} onChangeText={setSearch} />
              <TouchableOpacity onPress={() => setSelecting(null)}>
                <Text style={{ color: C.red, marginTop: 8 }}>Cancel</Text>
              </TouchableOpacity>
            </View>
            <FlatList data={filtered} keyExtractor={p => p.id}
              renderItem={({ item }) => (
                <TouchableOpacity style={s.playerRow} onPress={() => {
                  if (selecting === 'partner') setPartner(item);
                  else if (selecting === 'opp1') setOpp1(item);
                  else setOpp2(item);
                  setSelecting(null);
                }}>
                  <Text style={s.playerName}>{item.name}</Text>
                  <Text style={[s.muted, { color: C.yellow }]}>{item.elo_rating} ELO</Text>
                </TouchableOpacity>
              )}
            />
          </SafeAreaView>
        </Modal>
      </View>
    );
  }

  if (step === 3 && match) return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 24 }}>
      <Text style={s.screenTitle}>Match Created! 🎉</Text>
      <Text style={[s.muted, { marginBottom: 24 }]}>Share these PINs on court</Text>

      <View style={[s.card, { marginBottom: 16, alignItems: 'center' }]}>
        <Text style={[s.muted, { marginBottom: 8 }]}>YOUR TEAM PIN</Text>
        <Text style={s.pin}>{match.team1_pin}</Text>
        <Text style={s.muted}>Share with your partner</Text>
      </View>

      <View style={[s.card, { marginBottom: 24, alignItems: 'center' }]}>
        <Text style={[s.muted, { marginBottom: 8 }]}>OPPONENT PIN</Text>
        <Text style={[s.pin, { color: C.red }]}>{match.team2_pin}</Text>
        <Text style={s.muted}>Share with the other team</Text>
      </View>

      <Text style={[s.muted, { textAlign: 'center', marginBottom: 24 }]}>
        Once opponents join with their PIN, play your match.{'\n'}
        Submit scores from Profile when done.
      </Text>

      <TouchableOpacity style={s.btnGreen} onPress={onDone}>
        <Text style={s.btnTxt}>Go to Leaderboard</Text>
      </TouchableOpacity>
    </ScrollView>
  );

  return null;
}

// ─────────────────────────────────────────────────────────────────
// JOIN MATCH
// ─────────────────────────────────────────────────────────────────
function JoinMatchScreen({ user, player, onDone }) {
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [joined, setJoined] = useState(null);

  async function joinMatch() {
    if (pin.length !== 4) return setError('Enter a 4-digit PIN');
    setLoading(true); setError('');

    const { data: matches } = await supabase.from('matches')
      .select('*')
      .or(`team1_pin.eq.${pin},team2_pin.eq.${pin}`)
      .in('status', ['WAITING', 'ACTIVE']);

    if (!matches || matches.length === 0) {
      setError('PIN not found. Check the PIN and try again.');
      setLoading(false); return;
    }

    const match = matches[0];
    const isTeam1 = match.team1_pin === pin;
    const team = isTeam1 ? 'Team 1' : 'Team 2 (Opponents)';

    // Check player isn't already in
    const allIds = [match.team1_player1, match.team1_player2, match.team2_player1, match.team2_player2];
    if (allIds.includes(user.id)) {
      setError("You're already in this match.");
      setLoading(false); return;
    }

    // Add player to empty slot
    let update = {};
    if (isTeam1 && !match.team1_player2) update.team1_player2 = user.id;
    else if (!isTeam1 && !match.team2_player1) update.team2_player1 = user.id;
    else if (!isTeam1 && !match.team2_player2) update.team2_player2 = user.id;
    else { setError('This team is already full.'); setLoading(false); return; }

    await supabase.from('matches').update(update).eq('id', match.id);
    setJoined({ match, team });
    setLoading(false);
  }

  if (joined) return (
    <View style={[s.center, { flex: 1, padding: 24 }]}>
      <Text style={{ fontSize: 48, marginBottom: 16 }}>✅</Text>
      <Text style={s.screenTitle}>Joined!</Text>
      <Text style={[s.muted, { textAlign: 'center', marginBottom: 8 }]}>You're on {joined.team}</Text>
      <Text style={[s.muted, { textAlign: 'center', marginBottom: 32 }]}>
        Go play. Submit your score from Profile when done.
      </Text>
      <TouchableOpacity style={s.btnGreen} onPress={onDone}>
        <Text style={s.btnTxt}>Go to Leaderboard</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <View style={[s.center, { flex: 1, padding: 24 }]}>
        <Text style={s.screenTitle}>Join a Match</Text>
        <Text style={[s.muted, { marginBottom: 32, textAlign: 'center' }]}>
          Enter the PIN your teammate or opponent shared with you
        </Text>
        <TextInput
          style={[s.input, s.pinInput]}
          placeholder="0000"
          placeholderTextColor={C.border}
          value={pin}
          onChangeText={t => { setPin(t.replace(/\D/g,'')); setError(''); }}
          keyboardType="number-pad"
          maxLength={4}
        />
        {!!error && <Text style={[s.errorTxt, { marginBottom: 16 }]}>{error}</Text>}
        <TouchableOpacity style={[s.btnGreen, { width: '100%' }]} onPress={joinMatch} disabled={loading}>
          {loading ? <ActivityIndicator color={C.white} />
            : <Text style={s.btnTxt}>Join Match</Text>}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

// ─────────────────────────────────────────────────────────────────
// PROFILE + SCORE SUBMISSION
// ─────────────────────────────────────────────────────────────────
function ProfileScreen({ user, player }) {
  const [profile, setProfile] = useState(player);
  const [matches, setMatches] = useState([]);
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(null);
  const [myScore, setMyScore] = useState('');
  const [oppScore, setOppScore] = useState('');
  const [submitLoading, setSubmitLoading] = useState(false);
  const [allPlayers, setAllPlayers] = useState({});

  async function load() {
    setLoading(true);
    const { data: p } = await supabase.from('players').select('*').eq('id', user.id).single();
    setProfile(p);

    const { data: pl } = await supabase.from('players').select('id, name');
    const map = {};
    (pl || []).forEach(x => { map[x.id] = x.name; });
    setAllPlayers(map);

    // Pending matches needing score submission
    const { data: pend } = await supabase.from('matches').select('*')
      .or(`team1_player1.eq.${user.id},team1_player2.eq.${user.id},team2_player1.eq.${user.id},team2_player2.eq.${user.id}`)
      .in('status', ['ACTIVE', 'PENDING', 'DISPUTED']);
    setPending(pend || []);

    // Recent confirmed matches
    const { data: hist } = await supabase.from('matches').select('*')
      .or(`team1_player1.eq.${user.id},team1_player2.eq.${user.id},team2_player1.eq.${user.id},team2_player2.eq.${user.id}`)
      .eq('status', 'CONFIRMED')
      .order('created_at', { ascending: false }).limit(10);
    setMatches(hist || []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  function isTeam1(match) {
    return match.team1_player1 === user.id || match.team1_player2 === user.id;
  }

  async function submitScore(match) {
    if (!myScore || !oppScore) return Alert.alert('Enter both scores');
    setSubmitLoading(true);

    const team = isTeam1(match) ? 'TEAM1' : 'TEAM2';
    const t1Score = isTeam1(match) ? parseInt(myScore) : parseInt(oppScore);
    const t2Score = isTeam1(match) ? parseInt(oppScore) : parseInt(myScore);

    // Save submission
    await supabase.from('score_submissions').insert({
      match_id: match.id, submitted_by: user.id,
      submitting_team: team, team1_score: t1Score, team2_score: t2Score,
    });

    // Check if other team submitted
    const { data: subs } = await supabase.from('score_submissions')
      .select('*').eq('match_id', match.id);

    if (subs && subs.length >= 2) {
      const sub1 = subs[0], sub2 = subs[1];
      if (sub1.team1_score === sub2.team1_score && sub1.team2_score === sub2.team2_score) {
        // Scores agree — confirm and update ELO
        await confirmMatch(match, sub1.team1_score, sub1.team2_score);
      } else {
        // Disputed
        await supabase.from('matches').update({ status: 'DISPUTED' }).eq('id', match.id);
        Alert.alert('Score Mismatch', 'Scores don\'t match. Both teams need to resubmit.');
        // Clear old submissions
        await supabase.from('score_submissions').delete().eq('match_id', match.id);
      }
    } else {
      // Waiting for other team
      await supabase.from('matches').update({ status: 'PENDING' }).eq('id', match.id);
      Alert.alert('Score Submitted', 'Waiting for the other team to submit their score.');
    }

    setSubmitting(null); setMyScore(''); setOppScore('');
    setSubmitLoading(false);
    load();
  }

  async function confirmMatch(match, t1Score, t2Score) {
    const team1Won = t1Score > t2Score;

    // Get all 4 players' current ratings
    const playerIds = [match.team1_player1, match.team1_player2,
                       match.team2_player1, match.team2_player2].filter(Boolean);
    const { data: players } = await supabase.from('players')
      .select('id, elo_rating, wins, losses').in('id', playerIds);
    const pm = {};
    players.forEach(p => { pm[p.id] = p; });

    // Calculate team average ratings
    const t1ids = [match.team1_player1, match.team1_player2].filter(Boolean);
    const t2ids = [match.team2_player1, match.team2_player2].filter(Boolean);
    const t1avg = t1ids.reduce((s, id) => s + (pm[id]?.elo_rating || 1000), 0) / t1ids.length;
    const t2avg = t2ids.reduce((s, id) => s + (pm[id]?.elo_rating || 1000), 0) / t2ids.length;

    const t1delta = calcElo(t1avg, t2avg, team1Won);
    const t2delta = calcElo(t2avg, t1avg, !team1Won);

    // Update each player
    const updates = [
      ...t1ids.map(id => ({
        id, elo_rating: (pm[id]?.elo_rating || 1000) + t1delta,
        wins: (pm[id]?.wins || 0) + (team1Won ? 1 : 0),
        losses: (pm[id]?.losses || 0) + (team1Won ? 0 : 1),
      })),
      ...t2ids.map(id => ({
        id, elo_rating: (pm[id]?.elo_rating || 1000) + t2delta,
        wins: (pm[id]?.wins || 0) + (team1Won ? 0 : 1),
        losses: (pm[id]?.losses || 0) + (team1Won ? 1 : 0),
      })),
    ];

    for (const u of updates) {
      await supabase.from('players').update({
        elo_rating: u.elo_rating, wins: u.wins, losses: u.losses,
      }).eq('id', u.id);
    }

    await supabase.from('matches').update({
      status: 'CONFIRMED', team1_score: t1Score, team2_score: t2Score,
    }).eq('id', match.id);

    const myDelta = t1ids.includes(user.id) ? t1delta : t2delta;
    const won = t1ids.includes(user.id) ? team1Won : !team1Won;
    Alert.alert(
      won ? '🏆 You Won!' : '💀 You Lost',
      `Rating change: ${myDelta > 0 ? '+' : ''}${myDelta}`,
    );
  }

  function getNames(match) {
    const n = allPlayers;
    if (match.type === 'SINGLES') {
      return `${n[match.team1_player1]||'?'} vs ${n[match.team2_player1]||'?'}`;
    }
    return `${n[match.team1_player1]||'?'} & ${n[match.team1_player2]||'?'} vs ${n[match.team2_player1]||'?'} & ${n[match.team2_player2]||'?'}`;
  }

  const winPct = profile && (profile.wins + profile.losses) > 0
    ? Math.round(profile.wins / (profile.wins + profile.losses) * 100) : 0;

  if (loading) return <View style={s.center}><ActivityIndicator color={C.green} size="large" /></View>;

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }}>
      {/* Profile card */}
      <View style={[s.card, { alignItems: 'center', marginBottom: 16 }]}>
        <Text style={{ fontSize: 40, marginBottom: 8 }}>👤</Text>
        <Text style={[s.screenTitle, { marginBottom: 4 }]}>{profile?.name}</Text>
        <Text style={[s.eloNum, { fontSize: 36, color: C.green }]}>{profile?.elo_rating}</Text>
        <Text style={[s.muted, { marginBottom: 12 }]}>ELO Rating</Text>
        <View style={{ flexDirection: 'row', gap: 24 }}>
          <View style={{ alignItems: 'center' }}>
            <Text style={[s.playerName, { color: C.green }]}>{profile?.wins}</Text>
            <Text style={s.muted}>Wins</Text>
          </View>
          <View style={{ alignItems: 'center' }}>
            <Text style={[s.playerName, { color: C.red }]}>{profile?.losses}</Text>
            <Text style={s.muted}>Losses</Text>
          </View>
          <View style={{ alignItems: 'center' }}>
            <Text style={s.playerName}>{winPct}%</Text>
            <Text style={s.muted}>Win Rate</Text>
          </View>
        </View>
      </View>

      {/* Pending matches */}
      {pending.length > 0 && (
        <>
          <Text style={[s.sectionTitle, { color: C.yellow }]}>⚡ Submit Scores</Text>
          {pending.map(match => (
            <View key={match.id} style={[s.card, { marginBottom: 12 }]}>
              <Text style={s.muted}>{match.type} · {match.status}</Text>
              <Text style={[s.playerName, { marginVertical: 6 }]}>{getNames(match)}</Text>
              {submitting?.id === match.id ? (
                <View>
                  <Text style={[s.muted, { marginBottom: 8 }]}>
                    {isTeam1(match) ? 'Your team' : 'Your team'} score vs opponents:
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 12, marginBottom: 12 }}>
                    <TextInput style={[s.input, { flex: 1, textAlign: 'center', fontSize: 24 }]}
                      placeholder="You" placeholderTextColor={C.muted}
                      value={myScore} onChangeText={setMyScore} keyboardType="number-pad" maxLength={2} />
                    <Text style={[s.playerName, { alignSelf: 'center' }]}>—</Text>
                    <TextInput style={[s.input, { flex: 1, textAlign: 'center', fontSize: 24 }]}
                      placeholder="Opp" placeholderTextColor={C.muted}
                      value={oppScore} onChangeText={setOppScore} keyboardType="number-pad" maxLength={2} />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity style={[s.btnGreen, { flex: 1 }]}
                      onPress={() => submitScore(match)} disabled={submitLoading}>
                      {submitLoading ? <ActivityIndicator color={C.white} />
                        : <Text style={s.btnTxt}>Submit</Text>}
                    </TouchableOpacity>
                    <TouchableOpacity style={[s.btnOutline, { flex: 1 }]}
                      onPress={() => setSubmitting(null)}>
                      <Text style={[s.btnTxt, { color: C.muted }]}>Cancel</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <TouchableOpacity style={s.btnGreen} onPress={() => setSubmitting(match)}>
                  <Text style={s.btnTxt}>Submit Score</Text>
                </TouchableOpacity>
              )}
            </View>
          ))}
        </>
      )}

      {/* Match history */}
      {matches.length > 0 && (
        <>
          <Text style={s.sectionTitle}>Recent Matches</Text>
          {matches.map(match => {
            const t1 = isTeam1(match);
            const myT1Score = match.team1_score, myT2Score = match.team2_score;
            const won = t1 ? myT1Score > myT2Score : myT2Score > myT1Score;
            return (
              <View key={match.id} style={[s.card, { marginBottom: 8, flexDirection: 'row', alignItems: 'center' }]}>
                <Text style={{ fontSize: 20, marginRight: 12 }}>{won ? '✅' : '❌'}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[s.muted, { fontSize: 11 }]}>{match.type}</Text>
                  <Text style={s.muted}>{getNames(match)}</Text>
                </View>
                <Text style={[s.playerName, { color: won ? C.green : C.red }]}>
                  {match.team1_score}–{match.team2_score}
                </Text>
              </View>
            );
          })}
        </>
      )}

      {/* Log out */}
      <TouchableOpacity style={[s.btnOutline, { marginTop: 24, marginBottom: 40 }]}
        onPress={() => supabase.auth.signOut()}>
        <Text style={[s.btnTxt, { color: C.red }]}>Log Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

// ─────────────────────────────────────────────────────────────────
// STYLES
// ─────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  center:       { alignItems: 'center', justifyContent: 'center' },
  card:         { backgroundColor: C.card, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: C.border, marginBottom: 8 },
  header:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderColor: C.border },
  headerTitle:  { fontSize: 18, fontWeight: '700', color: C.text },
  title:        { fontSize: 24, fontWeight: '800', color: C.text },
  screenTitle:  { fontSize: 22, fontWeight: '700', color: C.text, marginBottom: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: C.text, marginBottom: 10, marginTop: 8 },
  muted:        { fontSize: 13, color: C.muted },
  input:        { backgroundColor: C.card2, borderRadius: 10, borderWidth: 1, borderColor: C.border, color: C.text, padding: 14, fontSize: 15, marginBottom: 12 },
  pinInput:     { fontSize: 36, letterSpacing: 16, textAlign: 'center', color: C.yellow, fontWeight: '800', paddingVertical: 20 },
  btnGreen:     { backgroundColor: C.green, borderRadius: 10, padding: 14, alignItems: 'center' },
  btnOutline:   { borderRadius: 10, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: C.border },
  btnDisabled:  { opacity: 0.4 },
  btnTxt:       { color: C.white, fontWeight: '700', fontSize: 15 },
  errorTxt:     { color: C.red, fontSize: 13, marginBottom: 8 },
  toggle:       { flexDirection: 'row', backgroundColor: C.card2, borderRadius: 8, padding: 4, marginBottom: 20 },
  toggleBtn:    { flex: 1, padding: 10, borderRadius: 6, alignItems: 'center' },
  toggleActive: { backgroundColor: C.green },
  toggleTxt:    { fontWeight: '600', color: C.muted },
  tabBar:       { flexDirection: 'row', backgroundColor: C.card, borderTopWidth: 1, borderColor: C.border, paddingBottom: 4 },
  tabItem:      { flex: 1, alignItems: 'center', paddingVertical: 10 },
  tabLabel:     { fontSize: 11, color: C.muted, marginTop: 2 },
  playerRow:    { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 10, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: C.border },
  playerRowMe:  { borderColor: C.green, borderWidth: 1.5 },
  playerName:   { fontSize: 15, fontWeight: '600', color: C.text },
  rankNum:      { width: 36, fontSize: 16, textAlign: 'center', marginRight: 4 },
  eloBox:       { alignItems: 'center', minWidth: 56 },
  eloNum:       { fontSize: 18, fontWeight: '800', color: C.yellow },
  pin:          { fontSize: 48, fontWeight: '900', color: C.yellow, letterSpacing: 8, fontVariant: ['tabular-nums'] },
  bigBtn:       { backgroundColor: C.card, borderRadius: 14, padding: 24, marginBottom: 16, alignItems: 'center', borderWidth: 1, borderColor: C.border },
  bigBtnActive: { borderColor: C.green },
  bigBtnTxt:    { fontSize: 18, fontWeight: '700', color: C.text, marginTop: 8 },
  slotBtn:      { backgroundColor: C.card, borderRadius: 10, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: C.border },
  alertBanner:  { backgroundColor: '#2D2200', padding: 12, borderBottomWidth: 1, borderColor: C.yellow },
  alertTxt:     { color: C.yellow, fontSize: 13, textAlign: 'center' },
});
