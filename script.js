// Global state
let vocabularyData = [];
let filteredVocabulary = [];
let questionQueue = [];
let wrongItems = [];
let currentQuestion = null;
let quizActive = false;
let correctAnswers = 0;
let totalQuestions = 0;
let currentMode = 'cs-to-de'; // Czech to German or German to Czech
let currentQuestionType = 'translation'; // translation or plural
let quizHistory = [];

// Shuffle array using Fisher-Yates algorithm
function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

// Load vocabulary data
async function loadVocabulary() {
    try {
        console.log('Starting vocabulary load...');
        const response = await fetch('slovnik_lekce_1_az_9_upraveny.json');
        console.log('Response status:', response.status, response.statusText);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        console.log('Data loaded, structure:', data);
        console.log('polozky exists:', !!data.polozky);
        console.log('polozky is array:', Array.isArray(data.polozky));
        
        if (!data.polozky || !Array.isArray(data.polozky)) {
            throw new Error('Invalid data structure: missing or invalid polozky field');
        }
        
        vocabularyData = data.polozky;
        console.log('Vocabulary loaded successfully:', vocabularyData.length, 'items');
        updateAvailableItems();
    } catch (error) {
        console.error('Error loading vocabulary:', error);
        console.error('Error message:', error.message);
        console.error('Error stack:', error.stack);
        alert('Chyba při načítání slovníku!\n\nKontrola:\n- Je Live Server spuštěný?\n- Je soubor slovnik_lekce_1_az_9_upraveny.json ve stejné složce?\n\nChyba: ' + error.message);
    }
}

// Filter vocabulary based on current settings
function filterVocabulary() {
    const lesson = document.getElementById('lesson-filter').value;
    const wordType = document.getElementById('word-type-filter').value;
    const gender = document.getElementById('gender-filter').value;

    filteredVocabulary = vocabularyData.filter(item => {
        if (lesson && item.lekce !== parseInt(lesson)) return false;
        if (wordType && item.slovni_druh !== wordType) return false;
        if (gender && item.rod !== gender) return false;
        return true;
    });

    return filteredVocabulary;
}

// Update the count of available items
function updateAvailableItems() {
    if (quizActive) {
        document.getElementById('available-items').textContent = `Zbývající slovíčka: ${questionQueue.length}`;
    } else {
        const filteredCount = filterVocabulary().length;
        document.getElementById('available-items').textContent = `Dostupná slovíčka: ${filteredCount}`;
    }
}

// Generate the next question from the quiz queue
function generateQuestion() {
    if (questionQueue.length === 0) {
        return null;
    }

    const item = questionQueue.shift();
    const includePlural = document.getElementById('include-plural').checked;
    const shouldAskPlural = includePlural && Math.random() < 0.2 && item.slovni_druh === 'podstatné jméno' && item.mnozne_cislo;

    if (shouldAskPlural) {
        currentQuestionType = 'plural';
        return {
            type: 'plural',
            item: item,
            correctAnswer: item.mnozne_cislo.split(/\s*[;\/]\s*/)[0].trim(), // Take first form if multiple
            prompt: `Nominativ plural od: "${item.rod} ${item.nemecky}"`,
            explanation: `Jednotné číslo: ${item.rod} ${item.nemecky}`
        };
    }

    currentQuestionType = 'translation';
    const germanWord = item.slovni_druh === 'podstatné jméno' ? `${item.rod} ${item.nemecky}` : item.nemecky;

    if (currentMode === 'cs-to-de') {
        return {
            type: 'translation',
            item: item,
            mode: 'cs-to-de',
            prompt: item.cesky,
            correctAnswer: germanWord,
            explanation: `${item.cesky} = ${germanWord}`
        };
    } else {
        return {
            type: 'translation',
            item: item,
            mode: 'de-to-cs',
            prompt: germanWord,
            correctAnswer: item.cesky,
            explanation: `${germanWord} = ${item.cesky}`
        };
    }
}

// Normalize answer for comparison (remove case sensitivity, extra spaces)
function normalizeAnswer(answer) {
    return answer.trim().toLowerCase().replace(/\s+/g, ' ');
}

function insertSpecialCharacter(char) {
    const answerInput = document.getElementById('answer-input');
    if (!answerInput) return;

    const start = answerInput.selectionStart;
    const end = answerInput.selectionEnd;
    const currentValue = answerInput.value;
    answerInput.value = currentValue.slice(0, start) + char + currentValue.slice(end);
    answerInput.selectionStart = answerInput.selectionEnd = start + char.length;
    answerInput.focus();
}

// Check if answer is correct
function checkAnswer(userAnswer, correctAnswer) {
    const normalized = normalizeAnswer(userAnswer);
    const correctNormalized = normalizeAnswer(correctAnswer);
    
    // Allow multiple possible answers separated by semicolon or slash
    const possibleAnswers = correctNormalized.split(/[;\/]/).map(a => a.trim());
    
    return possibleAnswers.some(answer => normalized === answer || normalized.includes(answer) || answer.includes(normalized));
}

// Display question on screen
function displayQuestion(question) {
    if (!question) return;

    let html = `
        <div class="question-display">
            <div class="question-controls-top">
                <div class="question-type-badge">${currentQuestionType === 'plural' ? '📝 Množné číslo' : '🔤 Překlad'}</div>
                <button id="back-to-menu-btn" class="btn-back">← Zpět do Menu</button>
            </div>
            <div class="question-prompt">
                <p class="prompt-label">${currentQuestionType === 'plural' ? 'Jaké je nominativ plural?' : 'Přeložit:'}</p>
                <p class="prompt-text">${question.prompt}</p>
            </div>
            
            <div class="question-input">
                <input type="text" id="answer-input" placeholder="Zadejte odpověď..." autocomplete="off" autofocus>
                <button id="submit-btn" class="btn-submit">Odeslat</button>
            </div>

            <div class="special-chars">
                <button type="button" class="special-char-btn">ä</button>
                <button type="button" class="special-char-btn">ö</button>
                <button type="button" class="special-char-btn">ü</button>
                <button type="button" class="special-char-btn">Ä</button>
                <button type="button" class="special-char-btn">Ö</button>
                <button type="button" class="special-char-btn">Ü</button>
                <button type="button" class="special-char-btn">ß</button>
            </div>

            <div id="feedback-area"></div>
        </div>
    `;

    const content = document.getElementById('quiz-content');
    content.innerHTML = html;

    // Set up event listeners
    document.getElementById('submit-btn').addEventListener('click', submitAnswer);
    document.getElementById('back-to-menu-btn').addEventListener('click', backToMenu);
    const answerInput = document.getElementById('answer-input');
    answerInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') submitAnswer();
    });
    document.querySelectorAll('.special-char-btn').forEach(button => {
        button.addEventListener('click', () => {
            insertSpecialCharacter(button.textContent);
        });
    });
    answerInput.focus();
    answerInput.select();
}

// Submit answer and get feedback
function submitAnswer() {
    const userAnswer = document.getElementById('answer-input').value;
    
    if (!userAnswer.trim()) {
        showMessage('Prosím zadejte odpověď!', 'warning');
        return;
    }

    const isCorrect = checkAnswer(userAnswer, currentQuestion.correctAnswer);
    
    if (isCorrect) {
        correctAnswers++;
    } else {
        wrongItems.push(currentQuestion.item);
    }
    totalQuestions++;

    updateAvailableItems();
    updateScoreDisplay();

    if (questionQueue.length === 0) {
        endQuiz();
        return;
    }

    const feedbackArea = document.getElementById('feedback-area');
    const feedbackClass = isCorrect ? 'feedback-correct' : 'feedback-incorrect';
    
    let feedbackHtml = `
        <div class="feedback ${feedbackClass}">
            <p class="feedback-header">${isCorrect ? '✓ Správně!' : '✗ Chybně'}</p>
            <p class="feedback-explanation">${currentQuestion.explanation}</p>
    `;

    if (!isCorrect) {
        feedbackHtml += `<p class="feedback-answer">Správná odpověď: <strong>${currentQuestion.correctAnswer}</strong></p>`;
    }

    feedbackHtml += `
            <button id="next-btn" class="btn-next">Další Otázka</button>
        </div>
    `;

    feedbackArea.innerHTML = feedbackHtml;
    const nextBtn = document.getElementById('next-btn');
    nextBtn.addEventListener('click', nextQuestion);
    nextBtn.focus();
    
    // Disable input after answering
    document.getElementById('answer-input').disabled = true;
    document.getElementById('submit-btn').disabled = true;
}

// Move to next question
function nextQuestion() {
    if (questionQueue.length === 0) {
        endQuiz();
        return;
    }

    currentQuestion = generateQuestion();
    if (currentQuestion) {
        displayQuestion(currentQuestion);
    }
}

// Start the quiz
function startQuiz() {
    const filtered = filterVocabulary();
    if (filtered.length === 0) {
        showMessage('Žádná slovíčka nejsou k dispozici! Změňte filtry.', 'error');
        return;
    }

    questionQueue = shuffleArray([...filtered]);
    wrongItems = [];
    quizActive = true;
    correctAnswers = 0;
    totalQuestions = 0;
    
    // Hide filters during quiz
    document.querySelector('.filters-section').style.display = 'none';
    document.querySelector('.quiz-mode-section').style.display = 'none';
    document.getElementById('quiz-footer').style.display = 'block';

    updateAvailableItems();
    currentQuestion = generateQuestion();
    displayQuestion(currentQuestion);
    updateScoreDisplay();
}

// Back to menu
function backToMenu() {
    quizActive = false;
    correctAnswers = 0;
    totalQuestions = 0;
    questionQueue = [];
    wrongItems = [];
    
    document.querySelector('.filters-section').style.display = 'block';
    document.querySelector('.quiz-mode-section').style.display = 'block';
    document.getElementById('quiz-footer').style.display = 'none';
    
    updateAvailableItems();

    const contentArea = document.getElementById('quiz-content');
    contentArea.innerHTML = '<div class="quiz-loading"><p>Klikněte na tlačítko níže pro začátek kvízu</p><button id="start-button" class="btn-start">Začít Kvíz</button></div>';
}

// End the quiz
function endQuiz() {
    quizActive = false;
    document.querySelector('.filters-section').style.display = 'none';
    document.querySelector('.quiz-mode-section').style.display = 'none';
    document.getElementById('quiz-footer').style.display = 'none';
    
    const contentArea = document.getElementById('quiz-content');
    const percentage = totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0;
    
    contentArea.innerHTML = `
        <div class="quiz-results quiz-results-fullscreen">
            <h2>Kvíz Ukončen! 🎉</h2>
            <div class="results-summary">
                <p>Správné odpovědi: <strong>${correctAnswers} / ${totalQuestions}</strong></p>
                <p>Úspěšnost: <strong>${percentage}%</strong></p>
            </div>
            <div class="results-rating">
                ${getRatingMessage(percentage)}
            </div>
            <div class="results-actions">
                <button id="restart-button" class="btn-start">Zkusit Znovu</button>
                <button id="back-to-menu-button" class="btn-start btn-secondary">Zpět do Menu</button>
                ${wrongItems.length > 0 ? `<button id="review-wrong-button" class="btn-start">Procvičit špatné (${wrongItems.length})</button>` : ''}
            </div>
        </div>
    `;

    document.getElementById('restart-button').addEventListener('click', () => {
        startQuiz();
    });

    document.getElementById('back-to-menu-button').addEventListener('click', backToMenu);

    if (wrongItems.length > 0) {
        document.getElementById('review-wrong-button').addEventListener('click', startReviewWrong);
    }
}

function startReviewWrong() {
    if (wrongItems.length === 0) {
        showMessage('Žádná špatná slovíčka k zopakování.', 'warning');
        return;
    }

    questionQueue = shuffleArray([...wrongItems]);
    wrongItems = [];
    quizActive = true;
    correctAnswers = 0;
    totalQuestions = 0;

    document.querySelector('.filters-section').style.display = 'none';
    document.querySelector('.quiz-mode-section').style.display = 'none';
    document.getElementById('quiz-footer').style.display = 'block';

    updateAvailableItems();
    currentQuestion = generateQuestion();
    displayQuestion(currentQuestion);
    updateScoreDisplay();
}

// Get rating message based on percentage
function getRatingMessage(percentage) {
    if (percentage === 100) return '<p class="rating excellent">Perfektní! 🌟 Svou znalost nemčiny máš opravdu skvělou!</p>';
    if (percentage >= 80) return '<p class="rating good">Výborně! 👍 Pokračuj v procvičování!</p>';
    if (percentage >= 60) return '<p class="rating fair">Slušně! 👌 Ještě trocha procvičování a budeš na tom lépe!</p>';
    if (percentage >= 40) return '<p class="rating poor">Není to špatné 📚 Zkus procvičit víc a příště to bude lepší!</p>';
    return '<p class="rating very_poor">Zkus to znovu! 💪 Procvičování je klíč k úspěchu!</p>';
}

// Update score display
function updateScoreDisplay() {
    document.getElementById('correct-count').textContent = correctAnswers;
    document.getElementById('total-count').textContent = totalQuestions;
    const percentage = totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0;
    document.getElementById('score-percent').textContent = percentage;
}

// Show message to user
function showMessage(message, type = 'info') {
    const feedbackArea = document.getElementById('feedback-area');
    if (feedbackArea) {
        feedbackArea.innerHTML = `<div class="feedback feedback-${type}"><p>${message}</p></div>`;
    }
}

// Event Listeners Setup
document.addEventListener('DOMContentLoaded', () => {
    // Load vocabulary on page load
    loadVocabulary();

    // Filter change listeners
    document.getElementById('lesson-filter').addEventListener('change', updateAvailableItems);
    document.getElementById('word-type-filter').addEventListener('change', updateAvailableItems);
    document.getElementById('gender-filter').addEventListener('change', updateAvailableItems);

    // Quiz mode toggle
    const modeButtons = document.querySelectorAll('.mode-btn');
    modeButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            modeButtons.forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            currentMode = e.target.dataset.mode;
        });
    });

    // Start button (initial)
    document.addEventListener('click', (e) => {
        if (e.target.id === 'start-button') {
            startQuiz();
        }
    });
});
