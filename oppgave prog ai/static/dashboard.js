// Dark theme toggle
function toggleTheme() {
    const body = document.body;
    const isDarkTheme = body.classList.toggle('dark-theme');
    const button = event.target;
    button.textContent = isDarkTheme ? '☀️' : '🌙';

    // Save preference
    localStorage.setItem('theme', isDarkTheme ? 'dark' : 'light');
}

// Load theme preference
document.addEventListener('DOMContentLoaded', function() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    if (savedTheme === 'dark') {
        document.body.classList.add('dark-theme');
        const buttons = document.querySelectorAll('.theme-toggle');
        buttons.forEach(btn => btn.textContent = '☀️');
    }
});

// Dashboard functionality
let currentTab = 'overview';

function switchTab(tabName) {
    // Hide all tabs
    const tabs = document.querySelectorAll('.tab-content');
    tabs.forEach(tab => tab.classList.remove('active'));

    // Show selected tab
    document.getElementById(tabName).classList.add('active');
    currentTab = tabName;

    // Load data when switching to certain tabs
    if (tabName === 'achievements') {
        loadAchievements();
    } else if (tabName === 'workouts') {
        loadSessions();
    } else if (tabName === 'photos') {
        loadPhotos();
    } else if (tabName === 'plans') {
        loadTrainingPlans();
    } else if (tabName === 'overview') {
        loadOverview();
    } else if (tabName === 'leaderboard') {
        loadLeaderboard();
    }
}

async function loadOverview() {
    try {
        // Load stats
        const achievementsRes = await fetch('/api/achievements');
        const achievementsData = await achievementsRes.json();

        const photosRes = await fetch('/api/photos');
        const photosData = await photosRes.json();

        const sessionsRes = await fetch('/api/sessions');
        const sessionsData = await sessionsRes.json();

        document.getElementById('totalWeight').textContent = Math.round(achievementsData.total_weight);
        document.getElementById('achievementCount').textContent = achievementsData.achievements.length;
        document.getElementById('photoCount').textContent = photosData.photos.length;
        document.getElementById('sessionCount').textContent = sessionsData.sessions.length;

        // Generate comparison chart
        generateComparisonChart(achievementsData.total_weight);
    } catch (error) {
        console.error('Error loading overview:', error);
    }
}

const animalComparisons = [
    { name: 'Ant', weight: 0.001, emoji: '🐜' },
    { name: 'Human', weight: 70, emoji: '👤' },
    { name: 'Lion', weight: 190, emoji: '🦁' },
    { name: 'Elephant', weight: 6000, emoji: '🐘' },
    { name: 'Blue Whale', weight: 150000, emoji: '🐋' },
    { name: 'Car', weight: 1500, emoji: '🚗' },
    { name: 'Bus', weight: 11000, emoji: '🚌' },
    { name: 'Airplane', weight: 74000, emoji: '✈️' },
];

function generateComparisonChart(userWeight) {
    const chart = document.getElementById('comparisonChart');
    chart.innerHTML = '';

    const relevantComparisons = animalComparisons.filter(animal => {
        // Show animals/objects that are close to user's weight
        return animal.weight > userWeight * 0.1 && animal.weight < userWeight * 10;
    });

    if (relevantComparisons.length === 0) {
        chart.innerHTML = '<p>Log more sessions to see comparisons!</p>';
        return;
    }

    relevantComparisons.forEach(comparison => {
        const ratio = userWeight / comparison.weight;
        const div = document.createElement('div');
        div.className = 'comparison-item';
        
        let comparison_text = '';
        if (ratio > 1) {
            comparison_text = `You've lifted ${(ratio).toFixed(1)}x more!`;
        } else {
            comparison_text = `${(1/ratio).toFixed(1)}x less than a ${comparison.name}`;
        }

        div.innerHTML = `
            <div class="animal-icon">${comparison.emoji}</div>
            <div class="comparison-animal">${comparison.name}</div>
            <div class="comparison-weight">${comparison.weight.toLocaleString()} kg</div>
            <p style="color: #666; font-size: 0.85rem; margin-top: 0.5rem;">${comparison_text}</p>
        `;
        chart.appendChild(div);
    });
}

// Training Form
document.getElementById('trainingForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const exercise = document.getElementById('exercise').value;
    const weight = parseFloat(document.getElementById('weight').value);
    const reps = parseInt(document.getElementById('reps').value);
    const sets = parseInt(document.getElementById('sets').value);
    const calories = parseFloat(document.getElementById('calories').value);

    try {
        const response = await fetch('/api/training-session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                exercise_name: exercise,
                weight: weight,
                reps: reps,
                sets: sets,
                calories_burned: calories
            })
        });

        if (response.ok) {
            alert('Training session logged successfully!');
            document.getElementById('trainingForm').reset();
            loadSessions();
            loadOverview();
        } else {
            alert('Error logging session');
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Error logging session');
    }
});

async function loadSessions() {
    try {
        const response = await fetch('/api/sessions');
        const data = await response.json();

        const sessionsList = document.getElementById('sessionsList');
        sessionsList.innerHTML = '';

        if (data.sessions.length === 0) {
            sessionsList.innerHTML = '<p style="text-align: center; padding: 2rem; color: var(--text-secondary);">No training sessions yet. Start logging!</p>';
            return;
        }

        // Group sessions by date
        const sessionsByDate = {};
        data.sessions.forEach(session => {
            const date = new Date(session.date).toLocaleDateString();
            if (!sessionsByDate[date]) {
                sessionsByDate[date] = [];
            }
            sessionsByDate[date].push(session);
        });

        // Reverse to show newest first
        const sortedDates = Object.keys(sessionsByDate).sort((a, b) => new Date(b) - new Date(a));

        sortedDates.forEach(date => {
            const dateHeader = document.createElement('div');
            dateHeader.style.marginTop = '2rem';
            dateHeader.style.marginBottom = '1rem';
            dateHeader.innerHTML = `
                <h3 style="color: var(--text-primary); font-size: 1.3rem; font-weight: 700; display: flex; align-items: center; gap: 0.5rem;">
                    📅 ${date}
                </h3>
            `;
            sessionsList.appendChild(dateHeader);

            sessionsByDate[date].forEach(session => {
                const card = document.createElement('div');
                card.className = 'session-card';
                const totalWeight = session.weight * session.reps * session.sets;
                const time = new Date(session.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

                card.innerHTML = `
                    <div class="session-header">
                        <div class="session-title">${session.exercise_name}</div>
                        <div class="session-date">⏰ ${time}</div>
                    </div>
                    <div class="session-details">
                        <div class="detail">
                            <div class="detail-label">Weight</div>
                            <div class="detail-value">${session.weight} kg</div>
                        </div>
                        <div class="detail">
                            <div class="detail-label">Reps × Sets</div>
                            <div class="detail-value">${session.reps} × ${session.sets}</div>
                        </div>
                        <div class="detail">
                            <div class="detail-label">Total Weight</div>
                            <div class="detail-value">${totalWeight} kg</div>
                        </div>
                        <div class="detail">
                            <div class="detail-label">Calories Burned</div>
                            <div class="detail-value">🔥 ${session.calories_burned} kcal</div>
                        </div>
                    </div>
                `;
                sessionsList.appendChild(card);
            });
        });
    } catch (error) {
        console.error('Error loading sessions:', error);
    }
}

// Photo Upload
function uploadPhoto() {
    const fileInput = document.getElementById('photoInput');
    const file = fileInput.files[0];

    if (!file) {
        alert('Please select a photo');
        return;
    }

    const formData = new FormData();
    formData.append('photo', file);

    fetch('/api/upload-photo', {
        method: 'POST',
        body: formData
    })
    .then(response => response.json())
    .then(data => {
        if (data.message) {
            alert('Photo uploaded successfully!');
            fileInput.value = '';
            loadPhotos();
        } else {
            alert('Error uploading photo: ' + data.error);
        }
    })
    .catch(error => {
        console.error('Error:', error);
        alert('Error uploading photo');
    });
}

async function loadPhotos() {
    try {
        const response = await fetch('/api/photos');
        const data = await response.json();

        const gallery = document.getElementById('photoGallery');
        gallery.innerHTML = '';

        if (data.photos.length === 0) {
            gallery.innerHTML = '<p>No photos yet. Upload your first progress photo!</p>';
            return;
        }

        data.photos.forEach(photo => {
            const card = document.createElement('div');
            card.className = 'photo-card';
            card.innerHTML = `
                <img src="${photo.url}" alt="Progress photo">
                <div class="photo-info">
                    <div class="photo-date">${photo.date}</div>
                </div>
            `;
            gallery.appendChild(card);
        });
    } catch (error) {
        console.error('Error loading photos:', error);
    }
}

// Training Plans
async function loadTrainingPlans() {
    try {
        const response = await fetch('/api/training-plans');
        const data = await response.json();

        const plansList = document.getElementById('plansList');
        plansList.innerHTML = '';

        data.plans.forEach(plan => {
            const card = document.createElement('div');
            card.className = 'plan-card';
            
            const exercisesList = plan.exercises.map(ex => `<li>${ex}</li>`).join('');

            card.innerHTML = `
                <div class="plan-name">${plan.name}</div>
                <span class="plan-difficulty ${plan.difficulty}">${plan.difficulty}</span>
                <div class="plan-description">${plan.description}</div>
                <div class="plan-exercises">
                    <h4>Exercises:</h4>
                    <ul class="exercise-list">
                        ${exercisesList}
                    </ul>
                </div>
            `;
            plansList.appendChild(card);
        });
    } catch (error) {
        console.error('Error loading plans:', error);
    }
}

// Achievements
async function loadAchievements() {
    try {
        const response = await fetch('/api/achievements');
        const data = await response.json();

        const achievementsList = document.getElementById('achievementsList');
        achievementsList.innerHTML = '';

        if (data.achievements.length === 0) {
            achievementsList.innerHTML = '<p>No achievements yet. Start training to unlock achievements!</p>';
            return;
        }

        data.achievements.forEach(achievement => {
            const card = document.createElement('div');
            card.className = 'achievement-card';
            card.innerHTML = `
                <div class="achievement-icon">${achievement.icon}</div>
                <div class="achievement-title">${achievement.title}</div>
                <div class="achievement-description">${achievement.description}</div>
                <div class="achievement-date">Unlocked: ${achievement.date}</div>
            `;
            achievementsList.appendChild(card);
        });

        document.getElementById('achievementCount').textContent = data.achievements.length;
    } catch (error) {
        console.error('Error loading achievements:', error);
    }
}

// Profile Management
async function loadProfile() {
    try {
        const response = await fetch('/api/profile');
        const data = await response.json();

        document.getElementById('profileAge').value = data.age || '';
        document.getElementById('profileWeight').value = data.weight || '';
        document.getElementById('profileHeight').value = data.height || '';
        document.getElementById('profileGoal').value = data.goal || '';

        if (data.bmi) {
            let bmiStatus = 'Normal';
            let bmiColor = '#2ecc71';
            if (data.bmi < 18.5) {
                bmiStatus = 'Underweight';
                bmiColor = '#3498db';
            } else if (data.bmi >= 25 && data.bmi < 30) {
                bmiStatus = 'Overweight';
                bmiColor = '#f39c12';
            } else if (data.bmi >= 30) {
                bmiStatus = 'Obese';
                bmiColor = '#e74c3c';
            }
            document.getElementById('bmiResult').innerHTML = `
                <div style="font-size: 1.2rem; margin-bottom: 0.5rem; color: ${bmiColor};">${bmiStatus}</div>
                <div>${data.bmi}</div>
            `;
        }
    } catch (error) {
        console.error('Error loading profile:', error);
    }
}

document.getElementById('profileForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    try {
        const response = await fetch('/api/profile', {
            method: 'PUT',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                age: document.getElementById('profileAge').value,
                weight: document.getElementById('profileWeight').value,
                height: document.getElementById('profileHeight').value,
                goal: document.getElementById('profileGoal').value
            })
        });

        if (response.ok) {
            alert('Profile updated successfully!');
            loadProfile();
        }
    } catch (error) {
        console.error('Error:', error);
    }
});

// Body Measurements
document.getElementById('measurementForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    try {
        const response = await fetch('/api/measurements', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                weight: document.getElementById('measWeight').value,
                chest: document.getElementById('measChest').value,
                waist: document.getElementById('measWaist').value,
                biceps: document.getElementById('measBiceps').value,
                thighs: document.getElementById('measThighs').value,
                body_fat: document.getElementById('measBodyFat').value
            })
        });

        if (response.ok) {
            alert('Measurement recorded!');
            document.getElementById('measurementForm').reset();
            loadMeasurements();
        }
    } catch (error) {
        console.error('Error:', error);
    }
});

async function loadMeasurements() {
    try {
        const response = await fetch('/api/measurements');
        const data = await response.json();

        const list = document.getElementById('measurementsList');
        list.innerHTML = '';

        if (data.measurements.length === 0) {
            list.innerHTML = '<p style="text-align: center; color: var(--text-secondary);">No measurements recorded yet.</p>';
            return;
        }

        data.measurements.forEach(m => {
            const card = document.createElement('div');
            card.className = 'measurement-card';
            card.innerHTML = `
                <div class="measurement-date">📅 ${m.date}</div>
                <div class="measurement-grid">
                    <div class="measurement-item">
                        <div class="measurement-label">Weight</div>
                        <div class="measurement-value">${m.weight} kg</div>
                    </div>
                    <div class="measurement-item">
                        <div class="measurement-label">Chest</div>
                        <div class="measurement-value">${m.chest} cm</div>
                    </div>
                    <div class="measurement-item">
                        <div class="measurement-label">Waist</div>
                        <div class="measurement-value">${m.waist} cm</div>
                    </div>
                    <div class="measurement-item">
                        <div class="measurement-label">Biceps</div>
                        <div class="measurement-value">${m.biceps} cm</div>
                    </div>
                    <div class="measurement-item">
                        <div class="measurement-label">Thighs</div>
                        <div class="measurement-value">${m.thighs} cm</div>
                    </div>
                    <div class="measurement-item">
                        <div class="measurement-label">Body Fat</div>
                        <div class="measurement-value">${m.body_fat}%</div>
                    </div>
                </div>
            `;
            list.appendChild(card);
        });
    } catch (error) {
        console.error('Error loading measurements:', error);
    }
}

// Nutrition Tracking
document.getElementById('nutritionForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    try {
        const response = await fetch('/api/nutrition', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                meal_name: document.getElementById('mealName').value,
                calories: document.getElementById('nutritionCalories').value,
                protein: document.getElementById('nutritionProtein').value,
                carbs: document.getElementById('nutritionCarbs').value,
                fat: document.getElementById('nutritionFat').value
            })
        });

        if (response.ok) {
            alert('Meal logged!');
            document.getElementById('nutritionForm').reset();
            loadNutrition();
        }
    } catch (error) {
        console.error('Error:', error);
    }
});

async function loadNutrition() {
    try {
        const response = await fetch('/api/nutrition');
        const data = await response.json();

        const statsDiv = document.getElementById('nutritionStats');
        statsDiv.innerHTML = `
            <div class="nutrition-stat">
                <div class="nutrition-stat-value">${Math.round(data.totals.calories)}</div>
                <div class="nutrition-stat-label">Calories 🔥</div>
            </div>
            <div class="nutrition-stat">
                <div class="nutrition-stat-value">${Math.round(data.totals.protein)}g</div>
                <div class="nutrition-stat-label">Protein 💪</div>
            </div>
            <div class="nutrition-stat">
                <div class="nutrition-stat-value">${Math.round(data.totals.carbs)}g</div>
                <div class="nutrition-stat-label">Carbs 🍞</div>
            </div>
            <div class="nutrition-stat">
                <div class="nutrition-stat-value">${Math.round(data.totals.fat)}g</div>
                <div class="nutrition-stat-label">Fat 🥑</div>
            </div>
        `;

        const listDiv = document.getElementById('nutritionList');
        listDiv.innerHTML = '';

        if (data.entries.length === 0) {
            listDiv.innerHTML = '<p style="text-align: center; color: var(--text-secondary);">No meals logged today.</p>';
            return;
        }

        data.entries.forEach(entry => {
            const card = document.createElement('div');
            card.className = 'nutrition-entry';
            card.innerHTML = `
                <div>
                    <div class="nutrition-entry-name">${entry.meal_name}</div>
                    <div class="nutrition-entry-macros">
                        <div class="macro">
                            <div class="macro-label">Cal</div>
                            <div class="macro-value">${entry.calories}</div>
                        </div>
                        <div class="macro">
                            <div class="macro-label">Pro</div>
                            <div class="macro-value">${entry.protein}g</div>
                        </div>
                        <div class="macro">
                            <div class="macro-label">Carbs</div>
                            <div class="macro-value">${entry.carbs}g</div>
                        </div>
                        <div class="macro">
                            <div class="macro-label">Fat</div>
                            <div class="macro-value">${entry.fat}g</div>
                        </div>
                    </div>
                </div>
                <div style="color: var(--text-secondary); font-size: 0.9rem;">${entry.date}</div>
            `;
            listDiv.appendChild(card);
        });
    } catch (error) {
        console.error('Error loading nutrition:', error);
    }
}

// Personal Records
document.getElementById('prForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    try {
        const response = await fetch('/api/personal-records', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                exercise_name: document.getElementById('prExercise').value,
                weight: document.getElementById('prWeight').value,
                reps: document.getElementById('prReps').value
            })
        });

        if (response.ok) {
            alert('PR saved!');
            document.getElementById('prForm').reset();
            loadPersonalRecords();
        }
    } catch (error) {
        console.error('Error:', error);
    }
});

async function loadPersonalRecords() {
    try {
        const response = await fetch('/api/personal-records');
        const data = await response.json();

        const prsList = document.getElementById('prsList');
        prsList.innerHTML = '';

        if (data.personal_records.length === 0) {
            prsList.innerHTML = '<p style="text-align: center; color: var(--text-secondary);">No personal records yet. Set your first PR!</p>';
            return;
        }

        data.personal_records.forEach(pr => {
            const card = document.createElement('div');
            card.className = 'pr-card';
            card.innerHTML = `
                <div class="pr-exercise">${pr.exercise_name}</div>
                <div class="pr-weight">${pr.weight} kg</div>
                <div class="pr-info">
                    <span>${pr.reps} rep${pr.reps > 1 ? 's' : ''}</span>
                    <span>📅 ${pr.date}</span>
                </div>
            `;
            prsList.appendChild(card);
        });
    } catch (error) {
        console.error('Error loading personal records:', error);
    }
}

// Update switchTab to load new features
const originalSwitchTab = switchTab;
window.switchTab = function(tabName) {
    originalSwitchTab.call(this, tabName);

    if (tabName === 'profile') {
        loadProfile();
    } else if (tabName === 'measurements') {
        loadMeasurements();
    } else if (tabName === 'nutrition') {
        loadNutrition();
    } else if (tabName === 'prs') {
        loadPersonalRecords();
    } else if (tabName === 'leaderboard') {
        loadLeaderboard();
    }
};

// Leaderboard
async function loadLeaderboard() {
    try {
        const response = await fetch('/api/leaderboard');
        const data = await response.json();

        const listDiv = document.getElementById('leaderboardList');
        listDiv.innerHTML = '';

        if (!data.leaderboard || data.leaderboard.length === 0) {
            listDiv.innerHTML = '<p style="text-align: center; color: var(--text-secondary);">No users on leaderboard yet.</p>';
            return;
        }

        // Get current user's info
        try {
            const profileRes = await fetch('/api/profile');
            const profileData = await profileRes.json();
            const currentUserTotal = profileData.total_weight_lifted;

            let userRank = '--';
            for (let i = 0; i < data.leaderboard.length; i++) {
                if (data.leaderboard[i].username === profileData.username) {
                    if (i === 0) userRank = '🥇 #1';
                    else if (i === 1) userRank = '🥈 #2';
                    else if (i === 2) userRank = '🥉 #3';
                    else userRank = '#' + (i + 1);
                    break;
                }
            }

            document.getElementById('userRank').textContent = userRank;
            document.getElementById('userTotal').textContent = Math.round(currentUserTotal).toLocaleString();
        } catch (e) {
            console.log('Could not load user profile for comparison');
        }

        data.leaderboard.slice(0, 100).forEach((user, index) => {
            const card = document.createElement('div');
            card.className = 'leaderboard-entry';

            let rankBadgeClass = '';
            let rankIcon = '';
            if (index === 0) {
                rankBadgeClass = 'gold';
                rankIcon = '🥇';
            } else if (index === 1) {
                rankBadgeClass = 'silver';
                rankIcon = '🥈';
            } else if (index === 2) {
                rankBadgeClass = 'bronze';
                rankIcon = '🥉';
            } else {
                rankIcon = index + 1;
            }

            card.innerHTML = `
                <div class="rank-badge ${rankBadgeClass}">${rankIcon}</div>
                <div class="leaderboard-info">
                    <div class="leaderboard-name">${user.username}</div>
                    <div class="leaderboard-stats">
                        <div class="stat-box">
                            <div class="stat-box-label">Weight Lifted</div>
                            <div class="stat-box-value">${Math.round(user.total_weight_lifted).toLocaleString()} kg</div>
                        </div>
                        <div class="stat-box">
                            <div class="stat-box-label">Workouts</div>
                            <div class="stat-box-value">${user.total_sessions}</div>
                        </div>
                        <div class="stat-box">
                            <div class="stat-box-label">Calories</div>
                            <div class="stat-box-value">${Math.round(user.total_calories).toLocaleString()}</div>
                        </div>
                        <div class="stat-box">
                            <div class="stat-box-label">Achievements</div>
                            <div class="stat-box-value">${user.achievements}</div>
                        </div>
                    </div>
                </div>
            `;
            listDiv.appendChild(card);
        });
    } catch (error) {
        console.error('Error loading leaderboard:', error);
        document.getElementById('leaderboardList').innerHTML = '<p style="color: red;">Error loading leaderboard</p>';
    }
}

// Load overview on page load
window.addEventListener('load', () => {
    loadOverview();
});
