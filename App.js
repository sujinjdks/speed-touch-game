import React, { useState, useEffect, useRef } from 'react';
import { initializeApp } from "firebase/app";
import { getDatabase, ref, onValue, set, update } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyCdj2nhm2VVXre9HRTxJBzacRE-Y8BMp90",
  authDomain: "speed-touch-game.firebaseapp.com",
  databaseURL: "https://speed-touch-game-default-rtdb.firebaseio.com",
  projectId: "speed-touch-game",
  storageBucket: "speed-touch-game.firebasestorage.app",
  messagingSenderId: "914216660439",
  appId: "1:914216660439:web:a8898e2fadd11ebf686f92",
  measurementId: "G-L4BBKBBDFG"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

export default function App() {
  const [name, setName] = useState('');
  const [isJoined, setIsJoined] = useState(false);
  const [gameState, setGameState] = useState({ status: 'waiting', timeLeft: 30, bgImage: '', resetKey: 0 });
  const [myCount, setMyCount] = useState(0);
  const [leaderboard, setLeaderboard] = useState([]);
  const [localTime, setLocalTime] = useState(30);

  const countRef = useRef(0);
  const params = new URLSearchParams(window.location.search);
  const room = params.get('room') || 'default'; 
  const isAdmin = params.get('role') === 'admin';

  useEffect(() => {
    onValue(ref(db, `rooms/${room}/game_state`), (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setGameState(prev => {
          if (data.resetKey !== prev.resetKey) {
            countRef.current = 0;
            setMyCount(0);
          }
          return data;
        });
        if (data.status === 'playing') setLocalTime(data.timeLeft);
      }
    });
    onValue(ref(db, `rooms/${room}/scores`), (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const sorted = Object.entries(data)
          .map(([id, val]) => ({ name: val.name, count: val.count }))
          .sort((a, b) => b.count - a.count).slice(0, 10);
        setLeaderboard(sorted);
      }
    });
  }, [room]);

  useEffect(() => {
    let timer;
    if (gameState.status === 'playing' && localTime > 0) {
      timer = setInterval(() => {
        setLocalTime(prev => prev - 1);
      }, 1000);
    } else if (localTime === 0 && gameState.status === 'playing') {
      update(ref(db, `rooms/${room}/scores/${name}`), { name, count: countRef.current });
    }
    return () => clearInterval(timer);
  }, [gameState.status, localTime === 0]);

  // 원형 이미지를 클릭했을 때만 실행되는 함수
  const handleTouchCircle = (e) => {
    if (e) {
        e.preventDefault();
        e.stopPropagation(); // 부모 컨테이너로 클릭 이벤트가 전달되지 않게 막음
    }
    
    if (gameState.status === 'playing' && localTime > 0) {
      countRef.current += 1;
      setMyCount(countRef.current);
      if (countRef.current % 10 === 0) {
        update(ref(db, `rooms/${room}/scores/${name}`), { name, count: countRef.current });
      }
    }
  };

  const controlGame = (seconds) => {
    const newResetKey = Date.now();
    set(ref(db, `rooms/${room}/scores`), {}); 
    set(ref(db, `rooms/${room}/game_state`), { 
      ...gameState, 
      status: 'playing', 
      timeLeft: seconds, 
      resetKey: newResetKey 
    });
    countRef.current = 0;
    setMyCount(0);
    setLocalTime(seconds);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => update(ref(db, `rooms/${room}/game_state`), { ...gameState, bgImage: reader.result });
      reader.readAsDataURL(file);
    }
  };

  if (!isJoined && !isAdmin) {
    return (
      <div style={styles.container}>
        <h1 style={styles.title}>🔥 {room}팀 게임 🔥</h1>
        <input style={styles.input} placeholder="성함을 입력하세요" onChange={(e) => setName(e.target.value)} />
        <button style={styles.button} onClick={() => name && setIsJoined(true)}>참여하기</button>
      </div>
    );
  }

  return (
    // 배경 컨테이너의 터치는 막았습니다.
    <div style={styles.container}>
      {isAdmin ? (
        <div style={styles.adminPanel}>
          <h2>사회자 화면 ({room})</h2>
          <input type="file" onChange={handleImageUpload} />
          <hr />
          <button style={styles.adminBtn} onClick={() => controlGame(10)}>10초</button>
          <button style={styles.adminBtn} onClick={() => controlGame(20)}>20초</button>
          <button style={styles.adminBtn} onClick={() => controlGame(30)}>30초</button>
          <hr />
          <h3>실시간 순위</h3>
          {leaderboard.map((p, i) => <div key={i} style={styles.rankItem}>{i+1}등. {p.name} ({p.count})</div>)}
        </div>
      ) : (
        <div style={{textAlign: 'center'}}>
          {gameState.status === 'waiting' && <h2>신호를 기다리세요!</h2>}
          {gameState.status === 'playing' && (
            <>
              <h1 style={styles.timer}>⏱ {localTime}초</h1>
              {/* 여기에만 handleTouchCircle을 붙였습니다. */}
              <div 
                onPointerDown={handleTouchCircle}
                style={{
                    ...styles.circle, 
                    backgroundImage: `url(${gameState.bgImage})`, 
                    backgroundSize: 'cover', 
                    backgroundPosition: 'center',
                    cursor: 'pointer'
                }}>
                {!gameState.bgImage && "연타!!!"}
              </div>
              <h1 style={styles.countText}>{myCount}</h1>
            </>
          )}
          {(gameState.status === 'finished' || localTime === 0) && (
            <div><h1>🏁 종료! 기록: {myCount}회</h1></div>
          )}
        </div>
      )}
    </div>
  );
}

const styles = {
  container: { textAlign: 'center', height: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f0f4f8', userSelect: 'none', touchAction: 'none' },
  title: { color: '#007bff' },
  input: { padding: '15px', fontSize: '18px', borderRadius: '10px', marginBottom: '15px' },
  button: { padding: '15px 30px', fontSize: '20px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '10px' },
  circle: { width: '240px', height: '240px', backgroundColor: '#ff4757', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: '32px', fontWeight: 'bold', margin: '20px auto', border: '8px solid white', boxShadow: '0 10px 25px rgba(0,0,0,0.3)', active: { transform: 'scale(0.95)' } },
  timer: { fontSize: '56px', color: '#ff4757', fontWeight: 'bold' },
  countText: { fontSize: '72px', margin: '10px' },
  adminPanel: { padding: '25px', backgroundColor: 'white', borderRadius: '20px', width: '320px', boxShadow: '0 5px 20px rgba(0,0,0,0.1)' },
  adminBtn: { padding: '12px 18px', margin: '5px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold' },
  rankItem: { fontSize: '20px', margin: '5px 0', borderBottom: '1px solid #eee' }
};