import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Audio } from 'expo-av';
import {
  Animated,
  Image,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

const CHARACTERS = [
  { name: 'AKI',  cls: 'Swordsman', color: '#6ec7ff', bg: '#1a2d40', img: require('./assets/Aki.png'),  neutral: require('./assets/Aki-neutral.png'),  attack: require('./assets/Aki-attack.png')  },
  { name: 'HANA', cls: 'Mage',      color: '#ff99ca', bg: '#40172e', img: require('./assets/Hana.png'), neutral: require('./assets/Hana-neutral.png'), attack: require('./assets/Hana-attack.png') },
  { name: 'RIN',  cls: 'Archer',    color: '#88f0cf', bg: '#0f3028', img: require('./assets/Rin.png'),  neutral: require('./assets/Rin-neutral.png'),  attack: require('./assets/Rin-attack.png')  },
  { name: 'YUKI', cls: 'Katana',    color: '#c4a9ff', bg: '#2c1a52', img: require('./assets/Yuki.png'), neutral: require('./assets/Yuki-neutral.png'), attack: require('./assets/Yuki-attack.png') },
];

function CalcButton({ label, onPress, kind, wide, tall }) {
  const scale = useRef(new Animated.Value(1)).current;

  const onPressIn = () => {
    Animated.spring(scale, {
      toValue: 0.92,
      speed: 32,
      bounciness: 10,
      useNativeDriver: true,
    }).start();
  };

  const onPressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      speed: 28,
      bounciness: 8,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View
      style={[
        styles.buttonWrap,
        wide && styles.wide,
        tall && styles.tall,
        { transform: [{ scale }] },
      ]}
    >
      <Pressable
        style={({ pressed }) => [
          styles.button,
          kind === 'operator' && styles.operator,
          kind === 'utility' && styles.utility,
          kind === 'equals' && styles.equals,
          pressed && styles.pressed,
        ]}
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
      >
        <Text
          style={[
            styles.buttonText,
            kind === 'utility' && styles.utilityText,
            kind === 'operator' && styles.operatorText,
            kind === 'equals' && styles.equalsText,
          ]}
        >
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

export default function App() {
  const [expression, setExpression] = useState('');
  const [displayValue, setDisplayValue] = useState('0');
  const [history, setHistory] = useState([]);
  const [selectedChar, setSelectedChar] = useState(CHARACTERS[0]);
  const [isAttacking, setIsAttacking] = useState(false);
  const attackTimeout = useRef(null);
  const bobOne   = useRef(new Animated.Value(0)).current;
  const bobTwo   = useRef(new Animated.Value(0)).current;
  const bobThree = useRef(new Animated.Value(0)).current;
  const bobFour  = useRef(new Animated.Value(0)).current;
  const bobs = [bobOne, bobTwo, bobThree, bobFour];
  const buttonSoundRef = useRef(null);
  const equalSoundRef = useRef(null);

  useEffect(() => {
    const configs = [
      { node: bobOne,   toValue: -6, duration: 900  },
      { node: bobTwo,   toValue: -9, duration: 1100 },
      { node: bobThree, toValue: -7, duration: 950  },
      { node: bobFour,  toValue: -8, duration: 1050 },
    ];
    const loops = configs.map(({ node, toValue, duration }) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(node, { toValue, duration, useNativeDriver: true }),
          Animated.timing(node, { toValue: 0, duration, useNativeDriver: true }),
        ])
      )
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [bobOne, bobTwo, bobThree, bobFour]);

  useEffect(() => {
    let active = true;

    const loadSounds = async () => {
      let buttonSound = null;
      let equalSound = null;

      try {
        await Audio.setAudioModeAsync({
          playsInSilentModeIOS: true,
          shouldDuckAndroid: true,
        });
      } catch {
        // Continue even if mode setup fails; individual sounds may still work.
      }

      try {
        const loaded = await Audio.Sound.createAsync(
          require('./assets/sfx/aki/Button sound.wav')
        );
        buttonSound = loaded.sound;
      } catch {
        // Optional sound.
      }

      try {
        const loaded = await Audio.Sound.createAsync(
          require('./assets/sfx/aki/Equal sound.wav')
        );
        equalSound = loaded.sound;
      } catch {
        // Optional sound.
      }

      if (active) {
        buttonSoundRef.current = buttonSound;
        equalSoundRef.current = equalSound;
      } else {
        if (buttonSound) {
          await buttonSound.unloadAsync();
        }
        if (equalSound) {
          await equalSound.unloadAsync();
        }
      }
    };

    loadSounds();

    return () => {
      active = false;
      if (buttonSoundRef.current) {
        buttonSoundRef.current.unloadAsync();
      }
      if (equalSoundRef.current) {
        equalSoundRef.current.unloadAsync();
      }
    };
  }, []);

  const playSound = async (soundRef) => {
    if (!soundRef.current) {
      return;
    }

    try {
      await soundRef.current.replayAsync();
    } catch {
      // Ignore playback errors to avoid interrupting button actions.
    }
  };

  const appendValue = (value) => {
    const operators = ['+', '-', 'x', '/'];
    const last = expression.slice(-1);

    if (operators.includes(value)) {
      if (!expression) {
        return;
      }

      if (operators.includes(last)) {
        const nextExpression = `${expression.slice(0, -1)}${value}`;
        setExpression(nextExpression);
        setDisplayValue(nextExpression);
        return;
      }
    }

    if (value === '.') {
      const currentChunk = expression.split(/[+\-x/]/).pop();
      if (currentChunk.includes('.')) {
        return;
      }
    }

    const nextExpression = `${expression}${value}`;
    setExpression(nextExpression);
    setDisplayValue(nextExpression);
  };

  const clearAll = () => {
    setExpression('');
    setDisplayValue('0');
  };

  const clearHistory = () => {
    setHistory([]);
  };

  const backspace = () => {
    if (!expression) {
      return;
    }

    const nextExpression = expression.slice(0, -1);
    setExpression(nextExpression);
    setDisplayValue(nextExpression || '0');
  };

  const calculate = () => {
    if (!expression) {
      return;
    }

    try {
      const normalized = expression.replace(/x/g, '*');
      const answer = Function(`"use strict"; return (${normalized})`)();

      if (Number.isFinite(answer)) {
        const result = String(answer);
        const calculationText = expression;
        setHistory((prev) =>
          [{ equation: calculationText, result }, ...prev].slice(0, 8)
        );
        setExpression(result);
        setDisplayValue(result);
        return;
      }

      setExpression('');
      setDisplayValue('Error');
    } catch {
      setExpression('');
      setDisplayValue('Error');
    }
  };

  const triggerAttack = () => {
    setIsAttacking(true);
    if (attackTimeout.current) {
      clearTimeout(attackTimeout.current);
    }
    attackTimeout.current = setTimeout(() => {
      setIsAttacking(false);
      attackTimeout.current = null;
    }, 600);
  };

  const pressButton = (btn) => {
    playSound(btn.kind === 'equals' ? equalSoundRef : buttonSoundRef);
    triggerAttack();
    btn.onPress();
  };

  const rows = [
    [
      { label: 'AC', onPress: clearAll, kind: 'utility' },
      { label: 'DEL', onPress: backspace, kind: 'utility' },
      { label: '/', onPress: () => appendValue('/'), kind: 'operator' },
      { label: 'x', onPress: () => appendValue('x'), kind: 'operator' },
    ],
    [
      { label: '7', onPress: () => appendValue('7') },
      { label: '8', onPress: () => appendValue('8') },
      { label: '9', onPress: () => appendValue('9') },
      { label: '-', onPress: () => appendValue('-'), kind: 'operator' },
    ],
    [
      { label: '4', onPress: () => appendValue('4') },
      { label: '5', onPress: () => appendValue('5') },
      { label: '6', onPress: () => appendValue('6') },
      { label: '+', onPress: () => appendValue('+'), kind: 'operator' },
    ],
    [
      { label: '1', onPress: () => appendValue('1') },
      { label: '2', onPress: () => appendValue('2') },
      { label: '3', onPress: () => appendValue('3') },
      { label: '=', onPress: calculate, kind: 'equals', tall: true },
    ],
    [
      { label: '0', onPress: () => appendValue('0'), wide: true },
      { label: '.', onPress: () => appendValue('.') },
    ],
  ];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.bgCircleOne} />
      <View style={styles.bgCircleTwo} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >

      <View style={styles.headerWrap}>
        <Text style={styles.title}>Anime Calc</Text>
        <Text style={styles.subtitle}>A magical calculator for Android + iPhone</Text>
      </View>

      <View style={styles.characterRowWrap}>
        {CHARACTERS.map((c, i) => {
          const isSelected = selectedChar.name === c.name;
          return (
            <Animated.View
              key={c.name}
              style={[styles.characterPortraitCard, { backgroundColor: c.bg, borderColor: c.color, transform: [{ translateY: bobs[i] }] }, isSelected && styles.characterPortraitSelected]}
            >
              <Pressable
                style={styles.characterPortraitPressable}
                onPress={() => setSelectedChar(c)}
              >
                <Image
                  source={c.img}
                  style={styles.characterPortraitImage}
                  resizeMode="contain"
                />
                <View style={[styles.characterPortraitLabel, { borderTopColor: c.color }]}>
                  <Text style={[styles.characterPortraitName, { color: c.color }]}>{c.name}</Text>
                  <Text style={styles.characterPortraitClass}>{c.cls}</Text>
                  {isSelected && <Text style={[styles.characterPortraitActive, { color: c.color }]}>▶ ACTIVE</Text>}
                </View>
              </Pressable>
            </Animated.View>
          );
        })}
      </View>

      <View style={styles.calculatorShell}>
        <View style={styles.activeCharRow}>
          <View style={[styles.activeCharImgWrap, { borderColor: selectedChar.color, backgroundColor: selectedChar.bg }]}>
            <Image
              source={selectedChar.img}
              style={styles.activeCharBaseImg}
              resizeMode="contain"
            />
            {isAttacking && (
              <Image
                source={selectedChar.attack}
                style={styles.activeCharAttackImg}
                resizeMode="contain"
                pointerEvents="none"
              />
            )}
          </View>
          <View style={styles.displayWrap}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={styles.displayText}>
              {displayValue}
            </Text>
          </View>
        </View>

        <View style={styles.historyPanel}>
          <View style={styles.historyHeadRow}>
            <Text style={styles.historyTitle}>Recent Spells</Text>
            <Pressable onPress={clearHistory}>
              <Text style={styles.clearHistoryText}>Clear</Text>
            </Pressable>
          </View>

          {history.length === 0 ? (
            <Text style={styles.historyEmpty}>No calculations yet.</Text>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.historyScrollContent}
            >
              {history.map((item, index) => (
                <View key={`${item.equation}-${index}`} style={styles.historyChip}>
                  <Text style={styles.historyEquation}>{item.equation}</Text>
                  <Text style={styles.historyResult}>= {item.result}</Text>
                </View>
              ))}
            </ScrollView>
          )}
        </View>

        {rows.map((row, rowIndex) => (
          <View key={`row-${rowIndex}`} style={styles.row}>
            {row.map((btn) => (
              <CalcButton
                key={btn.label}
                label={btn.label}
                kind={btn.kind}
                wide={btn.wide}
                tall={btn.tall}
                onPress={() => pressButton(btn)}
              />
            ))}
          </View>
        ))}
      </View>

      </ScrollView>

      <StatusBar style="light" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#181725',
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  bgCircleOne: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: '#ff7bbf33',
    top: -70,
    left: -60,
  },
  bgCircleTwo: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: '#6ec7ff33',
    bottom: -70,
    right: -80,
  },
  headerWrap: {
    marginBottom: 10,
  },
  title: {
    color: '#ffe06e',
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  subtitle: {
    color: '#d2d2e2',
    fontSize: 14,
    marginTop: 2,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  characterRowWrap: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  characterPortraitCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1.5,
    overflow: 'hidden',
    alignItems: 'center',
  },
  characterPortraitSelected: {
    borderWidth: 3,
    shadowColor: '#fff',
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  characterPortraitPressable: {
    width: '100%',
    alignItems: 'center',
  },
  characterPortraitImage: {
    width: '100%',
    aspectRatio: 0.63,
  },
  characterPortraitLabel: {
    width: '100%',
    alignItems: 'center',
    paddingVertical: 5,
    borderTopWidth: 1,
  },
  characterPortraitName: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  characterPortraitClass: {
    color: '#a6a7bc',
    fontSize: 8,
    fontWeight: '700',
    marginTop: 1,
  },
  characterPortraitActive: {
    fontSize: 7,
    fontWeight: '900',
    marginTop: 2,
    letterSpacing: 0.3,
  },
  activeCharRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  activeCharImgWrap: {
    width: 64,
    height: 90,
    borderRadius: 12,
    borderWidth: 2,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  activeCharBaseImg: {
    width: '100%',
    height: '100%',
  },
  activeCharAttackImg: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  activeCharInfo: {
    flex: 0,
    width: 72,
    justifyContent: 'center',
  },
  activeCharName: {
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  activeCharClass: {
    color: '#a6a7bc',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 1,
  },
  activeCharStatus: {
    color: '#ffe486',
    fontSize: 10,
    fontWeight: '800',
    marginTop: 4,
  },
  calculatorShell: {
    minHeight: 440,
    backgroundColor: '#10101a',
    borderRadius: 24,
    padding: 14,
    borderWidth: 1,
    borderColor: '#373759',
  },
  displayWrap: {
    flex: 1,
    minHeight: 90,
    backgroundColor: '#1f2033',
    borderRadius: 16,
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  displayText: {
    color: '#ffffff',
    fontSize: 38,
    fontWeight: '900',
  },
  historyPanel: {
    backgroundColor: '#15162a',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#2a2c4d',
  },
  historyHeadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  historyTitle: {
    color: '#efe7ff',
    fontSize: 13,
    fontWeight: '800',
  },
  clearHistoryText: {
    color: '#8fc4ff',
    fontSize: 12,
    fontWeight: '800',
  },
  historyEmpty: {
    color: '#a6a7bc',
    fontSize: 12,
  },
  historyScrollContent: {
    gap: 8,
  },
  historyChip: {
    backgroundColor: '#232547',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minWidth: 102,
  },
  historyEquation: {
    color: '#d4d8ff',
    fontSize: 12,
    fontWeight: '700',
  },
  historyResult: {
    color: '#ffe486',
    fontSize: 13,
    fontWeight: '900',
    marginTop: 2,
  },
  row: {
    flexDirection: 'row',
    marginBottom: 8,
    gap: 8,
  },
  buttonWrap: {
    flex: 1,
  },
  button: {
    flex: 1,
    minHeight: 62,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#25263b',
  },
  buttonText: {
    color: '#f5f5fa',
    fontSize: 22,
    fontWeight: '800',
  },
  operator: {
    backgroundColor: '#ffba56',
  },
  operatorText: {
    color: '#311f00',
  },
  utility: {
    backgroundColor: '#88f0cf',
  },
  utilityText: {
    color: '#093227',
    fontSize: 16,
  },
  equals: {
    backgroundColor: '#ff6e9c',
  },
  equalsText: {
    color: '#2d0010',
    fontSize: 32,
    fontWeight: '900',
  },
  wide: {
    flex: 2.12,
  },
  tall: {
    minHeight: 132,
  },
  pressed: {
    opacity: 0.82,
  },
});
