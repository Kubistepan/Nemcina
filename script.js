// Global state
let vocabularyData = [];
let filteredVocabulary = [];
let currentQuestion = null;
let quizActive = false;
let correctAnswers = 0;
let totalQuestions = 0;
let currentMode = 'cs-to-de'; // Czech to German or German to Czech
let currentQuestionType = 'translation'; // translation or plural
let quizHistory = [];

// Load vocabulary data
async function loadVocabulary() {
    try {
        const response = await fetch('slovnik_lekce_1_az_9_upraveny.json');
        const data = await response.json();
        vocabularyData = data.polozky;
        updateAvailableItems();
        console.log('Vocabulary loaded:', vocabularyData.length, 'items');
    } catch (error) {
        console.error('Error loading vocabulary:', error);
        alert('Chyba při načítání slovníku!');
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

    updateAvailableItems();
    return filteredVocabulary;
}

// Update the count of available items
function updateAvailableItems() {
    const count = filterVocabulary().length;
    document.getElementById('available-items').textContent = `Dostupná slovíčka: ${count}`;
}

// Generate a random question
function generateQuestion() {
    if (filteredVocabulary.length === 0) {
        showMessage('Žádná slovíčka nejsou k dispozici! Změňte filtry.', 'error');
        return null;
    }

    // Check if we should generate plural question
    const includePlural = document.getElementById('include-plural').checked;
    const shouldAskPlural = includePlural && Math.random() < 0.2 && filteredVocabulary.some(v => v.slovni_druh === 'podstatné jméno' && v.mnozne_cislo);

    if (shouldAskPlural) {
        // Get a random noun with plural
        const nouns = filteredVocabulary.filter(v => v.slovni_druh === 'podstatné jméno' && v.mnozne_cislo);
        if (nouns.length > 0) {
            currentQuestionType = 'plural';
            const item = nouns[Math.floor(Math.random() * nouns.length)];
            return {
                type: 'plural',
                item: item,
                correctAnswer: item.mnozne_cislo.split(';')[0].trim(), // Take first form if multiple
                prompt: `Nominativ plural od: "${item.rod} ${item.nemecky}"`,
                explanation: `Jednotné číslo: ${item.rod} ${item.nemecky}`
            };
        }
    }

    // Generate regular translation question
    currentQuestionType = 'translation';
    const item = filteredVocabulary[Math.floor(Math.random() * filteredVocabulary.length)];
    
    if (currentMode === 'cs-to-de') {
        // Czech to German
        const germanWord = item.slovni_druh === 'podstatné jméno' ? `${item.rod} ${item.nemecky}` : item.nemecky;
        return {
            type: 'translation',
            item: item,
            mode: 'cs-to-de',
            prompt: item.cesky,
            correctAnswer: germanWord,
            explanation: `${item.cesky} = ${germanWord}`
        };
    } else {
        // German to Czech
        const germanWord = item.slovni_druh === 'podstatné jméno' ? `${item.rod} ${item.nemecky}` : item.nemecky;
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
            <div class="question-type-badge">${currentQuestionType === 'plural' ? '📝 Množné číslo' : '🔤 Překlad'}</div>
            <div class="question-prompt">
                <p class="prompt-label">${currentQuestionType === 'plural' ? 'Jaké je nominativ plural?' : 'Přeložit:'}</p>
                <p class="prompt-text">${question.prompt}</p>
            </div>
            
            <div class="question-input">
                <input type="text" id="answer-input" placeholder="Zadejte odpověď..." autocomplete="off" autofocus>
                <button id="submit-btn" class="btn-submit">Odeslat</button>
            </div>

            <div id="feedback-area"></div>
        </div>
    `;

    const content = document.getElementById('quiz-content');
    content.innerHTML = html;

    // Set up event listeners
    document.getElementById('submit-btn').addEventListener('click', submitAnswer);
    document.getElementById('answer-input').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') submitAnswer();
    });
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
    }
    totalQuestions++;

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
    document.getElementById('next-btn').addEventListener('click', nextQuestion);
    
    // Disable input after answering
    document.getElementById('answer-input').disabled = true;
    document.getElementById('submit-btn').disabled = true;

    // Update score display
    updateScoreDisplay();
}

// Move to next question
function nextQuestion() {
    currentQuestion = generateQuestion();
    if (currentQuestion) {
        displayQuestion(currentQuestion);
    }
}

// Start the quiz
function startQuiz() {
    if (filterVocabulary().length === 0) {
        showMessage('Žádná slovíčka nejsou k dispozici! Změňte filtry.', 'error');
        return;
    }

    quizActive = true;
    correctAnswers = 0;
    totalQuestions = 0;
    
    // Hide filters during quiz
    document.querySelector('.filters-section').style.display = 'none';
    document.querySelector('.quiz-mode-section').style.display = 'none';
    document.getElementById('quiz-footer').style.display = 'block';

    currentQuestion = generateQuestion();
    displayQuestion(currentQuestion);
    updateScoreDisplay();
}

// End the quiz
function endQuiz() {
    quizActive = false;
    document.querySelector('.filters-section').style.display = 'block';
    document.querySelector('.quiz-mode-section').style.display = 'block';
    document.getElementById('quiz-footer').style.display = 'none';
    
    const contentArea = document.getElementById('quiz-content');
    const percentage = totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0;
    
    contentArea.innerHTML = `
        <div class="quiz-results">
            <h2>Kvíz Ukončen! 🎉</h2>
            <div class="results-summary">
                <p>Správné odpovědi: <strong>${correctAnswers} / ${totalQuestions}</strong></p>
                <p>Úspěšnost: <strong>${percentage}%</strong></p>
            </div>
            <div class="results-rating">
                ${getRatingMessage(percentage)}
            </div>
            <button id="restart-button" class="btn-start">Zkusit Znovu</button>
        </div>
    `;

    document.getElementById('restart-button').addEventListener('click', () => {
        contentArea.innerHTML = '<div class="quiz-loading"><p>Klikněte na tlačítko níže pro začátek kvízu</p><button id="start-button" class="btn-start">Začít Kvíz</button></div>';
        document.getElementById('start-button').addEventListener('click', startQuiz);
    });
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
