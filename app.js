// =========================================
// 1. 동물 데이터 정의 (선생님께서 주신 총 10종)
// =========================================
const animalData = [
    { name: '사자', emoji: '🦁' },
    { name: '토끼', emoji: '🐰' },
    { name: '곰', emoji: '🐻' },
    { name: '코끼리', emoji: '🐘' },
    { name: '기린', emoji: '🦒' },
    { name: '고양이', emoji: '🐱' },
    { name: '강아지', emoji: '🐶' },
    { name: '호랑이', emoji: '🐯' },
    { name: '코뿔소', emoji: '🦏' },
    { name: '도마뱀', emoji: '🦎' }
];

// 2. 게임 상태 변수
let currentScore = 0;           // 현재 점수
let currentQuestionIndex = 0;   // 현재 진행 중인 문제 번호 (0 ~ 9)
const maxQuestions = 10;        // 총 출제할 문제 수
let currentAnimal = null;       // 현재 문제로 출제된 동물
let animalQueue = [];           // 10마리의 순서가 담긴 큐
let audioCtx;                   // 효과음을 위한 오디오 컨텍스트

// =========================================
// 3. 효과음(웹 오디오 API) 생성 로직
// =========================================
function initAudio() {
    // 브라우저에서 지원하는 오디오 컨텍스트 생성 (사파리 호환성 포함)
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    // 브라우저 정책상 잠겨있으면 풀어줍니다. (반드시 사용자 클릭 시점에 호출되어야 함)
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

// 삐~ 소리를 만들어주는 기본 함수 (주파수, 시작시간, 길이, 파형)
function playTone(frequency, startTimeOffset, duration, type = 'sine') {
    if (!audioCtx) return;
    
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    oscillator.type = type; // 파형 (sine: 부드러운 소리, triangle: 약간 둔탁한 소리)
    oscillator.frequency.value = frequency; // 음높이 설정
    
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    const startTime = audioCtx.currentTime + startTimeOffset;
    
    // 아이들 귀에 자극적이지 않게 볼륨을 설정하고 서서히 줄어들게 합니다.
    gainNode.gain.setValueAtTime(0.3, startTime); // 처음 볼륨 30%
    gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + duration); // 자연스럽게 사라짐
    
    oscillator.start(startTime);
    oscillator.stop(startTime + duration);
}

// 정답 효과음 (경쾌한 딩동댕 🎵 - 도, 미, 솔)
function playCorrectSound() {
    playTone(523.25, 0, 0.2);      // 도 (C5)
    playTone(659.25, 0.15, 0.2);   // 미 (E5)
    playTone(783.99, 0.3, 0.5);    // 솔 (G5)
}

// 오답 효과음 (낮고 아쉬운 소리 💦)
function playWrongSound() {
    playTone(300, 0, 0.2, 'triangle'); 
    playTone(250, 0.15, 0.4, 'triangle');
}

// HTML 문서가 모두 불러와진 후 스크립트가 실행되도록 합니다.
document.addEventListener('DOMContentLoaded', () => {
    // 필요한 HTML 요소들을 가져옵니다.
    const mainScreen = document.getElementById('main-screen');
    const quizScreen = document.getElementById('quiz-screen');
    const resultScreen = document.getElementById('result-screen');
    const startBtn = document.getElementById('start-btn');
    const restartBtn = document.getElementById('restart-btn');
    
    // 퀴즈 화면 및 결과 화면 요소들
    const scoreElement = document.getElementById('score');
    const progressText = document.getElementById('progress-text');
    const finalScoreElement = document.getElementById('final-score');
    const animalEmoji = document.getElementById('animal-emoji');
    const choicesContainer = document.getElementById('choices-container');
    const feedbackMsg = document.getElementById('feedback-msg');

    // 메인 화면에서 게임 시작 버튼 클릭 시
    startBtn.addEventListener('click', () => {
        mainScreen.classList.remove('active');
        quizScreen.classList.add('active');
        initAudio();
        startGame();
    });

    // 결과 화면에서 다시 하기 버튼 클릭 시
    restartBtn.addEventListener('click', () => {
        resultScreen.classList.remove('active');
        quizScreen.classList.add('active');
        startGame();
    });

    // 게임 시작 함수
    function startGame() {
        currentScore = 0;
        currentQuestionIndex = 0;
        // 총 10종의 동물을 무작위로 섞어서 출제 순서(큐)를 만듭니다.
        animalQueue = [...animalData].sort(() => Math.random() - 0.5);
        
        updateScoreDisplay();
        nextQuestion();
    }

    // 점수 및 진행 상황 업데이트 함수
    function updateScoreDisplay() {
        scoreElement.textContent = currentScore;
        // 0부터 시작하므로 보여줄 땐 +1을 해줍니다 (예: 1/10)
        const displayProgress = Math.min(currentQuestionIndex + 1, maxQuestions);
        progressText.textContent = displayProgress;
    }

    // 다음 문제 출제 함수
    function nextQuestion() {
        // 모든 문제(10개)를 다 풀었다면 결과 화면으로 넘어갑니다.
        if (currentQuestionIndex >= maxQuestions) {
            showResultScreen();
            return;
        }

        // 이번 문제의 동물을 순서대로 꺼냅니다.
        currentAnimal = animalQueue[currentQuestionIndex];

        // 오답 2마리 고르기 (현재 동물을 제외한 나머지 중 2마리 무작위)
        const otherAnimals = animalData.filter(animal => animal.name !== currentAnimal.name);
        const wrongAnswers = otherAnimals.sort(() => Math.random() - 0.5).slice(0, 2);
        
        // 정답(1개)과 오답(2개)을 합쳐서 보기 버튼 3개용 배열을 만들고 무작위 섞기
        const choices = [currentAnimal, ...wrongAnswers].sort(() => Math.random() - 0.5);

        // 5. 화면 갱신
        animalEmoji.textContent = currentAnimal.emoji;
        animalEmoji.classList.add('shadow'); // 그림자(검은색 실루엣) 적용
        feedbackMsg.classList.remove('show'); // 이전 피드백 숨기기
        
        // 상하단 상태 갱신
        updateScoreDisplay();

        // 6. 보기 버튼 생성
        choicesContainer.innerHTML = ''; // 기존 버튼들 지우기
        choices.forEach(animal => {
            const btn = document.createElement('button');
            btn.classList.add('choice-btn');
            btn.textContent = animal.name;
            
            // 버튼 클릭 이벤트 연결
            btn.addEventListener('click', () => handleAnswer(animal.name, btn));
            choicesContainer.appendChild(btn);
        });
    }

    // 정답 확인 및 처리 함수
    function handleAnswer(selectedName, clickedBtn) {
        // 버튼을 클릭하면 중복 클릭을 막기 위해 3개의 보기 버튼을 모두 비활성화합니다.
        const allBtns = document.querySelectorAll('.choice-btn');
        allBtns.forEach(btn => btn.disabled = true);

        // 아이가 선택한 이름과 정답 동물의 이름이 같은지 확인합니다.
        if (selectedName === currentAnimal.name) {
            // [정답인 경우]
            animalEmoji.classList.remove('shadow'); // 그림자를 벗기고 진짜 동물 이모지 보여주기
            
            currentScore += 10; // 점수 10점 추가
            updateScoreDisplay();
            
            playCorrectSound(); // 정답 효과음 재생 🎵
            showFeedback('딩동댕! 🎵', '#4caf50'); // 초록색 계열의 긍정적인 시각 효과
        } else {
            // [오답인 경우] (아이가 실망하지 않게 부드럽게 표현)
            playWrongSound(); // 오답 효과음 재생 💦
            showFeedback('앗, 아쉬워요! 💦', '#ff5252'); // 빨간색 시각 효과
            clickedBtn.style.backgroundColor = '#ffcdd2'; // 누른 버튼 색상을 살짝 붉게 변경
        }

        // 문제를 하나 풀었으므로 문제 번호를 증가시킵니다.
        currentQuestionIndex++;

        // 선생님 요청사항: 시간 텀을 1~2초로 줄여주세요.
        setTimeout(() => {
            nextQuestion();
        }, 2000); // 2000 밀리초 = 2초
    }

    // 결과 화면 보여주기 함수
    function showResultScreen() {
        quizScreen.classList.remove('active');
        resultScreen.classList.add('active');
        finalScoreElement.textContent = currentScore;
        
        // 결과 화면 축하 딩동댕!
        playCorrectSound();
    }

    // 화면 가운데에 피드백(딩동댕)을 보여주는 애니메이션 함수
    function showFeedback(text, color) {
        feedbackMsg.textContent = text;
        feedbackMsg.style.color = color;
        
        // 애니메이션을 다시 실행하기 위한 코드 (클래스 뺐다가 다시 넣기)
        feedbackMsg.classList.remove('show');
        void feedbackMsg.offsetWidth; // 브라우저가 화면을 다시 그리도록 강제함
        feedbackMsg.classList.add('show');
    }
});
