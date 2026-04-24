from flask import Flask, render_template, request, jsonify, session, redirect, url_for
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename
import os
import secrets
from datetime import datetime
from functools import wraps

app = Flask(__name__)
# Generate a secure secret key if one doesn't exist
if os.environ.get('SECRET_KEY'):
    app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY')
else:
    app.config['SECRET_KEY'] = secrets.token_hex(32)

app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///gym_app.db'
app.config['UPLOAD_FOLDER'] = 'static/uploads'
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max file size
app.config['SESSION_COOKIE_SECURE'] = False  # Allow local testing without HTTPS
app.config['SESSION_COOKIE_HTTPONLY'] = True  # Prevent JavaScript access to session cookies
app.config['PERMANENT_SESSION_LIFETIME'] = 2592000  # 30 days

db = SQLAlchemy(app)

# Ensure upload folder exists
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

def ensure_user_table_columns():
    """Add missing SQLite columns for older local databases."""
    if not app.config['SQLALCHEMY_DATABASE_URI'].startswith('sqlite'):
        return

    inspector = db.inspect(db.engine)
    if 'user' not in inspector.get_table_names():
        return

    existing_columns = {col['name'] for col in inspector.get_columns('user')}
    missing_columns = []

    if 'total_weight_lifted' not in existing_columns:
        missing_columns.append("ALTER TABLE user ADD COLUMN total_weight_lifted FLOAT DEFAULT 0")
    if 'age' not in existing_columns:
        missing_columns.append("ALTER TABLE user ADD COLUMN age INTEGER DEFAULT 0")
    if 'weight' not in existing_columns:
        missing_columns.append("ALTER TABLE user ADD COLUMN weight FLOAT DEFAULT 0")
    if 'height' not in existing_columns:
        missing_columns.append("ALTER TABLE user ADD COLUMN height FLOAT DEFAULT 0")
    if 'goal' not in existing_columns:
        missing_columns.append("ALTER TABLE user ADD COLUMN goal VARCHAR(200) DEFAULT 'Build Muscle'")

    for statement in missing_columns:
        db.session.execute(db.text(statement))
    if missing_columns:
        db.session.commit()

with app.app_context():
    db.create_all()
    ensure_user_table_columns()

# Database Models
class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password = db.Column(db.String(200), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    total_weight_lifted = db.Column(db.Float, default=0)

    # Profile info
    age = db.Column(db.Integer, default=0)
    weight = db.Column(db.Float, default=0)  # in kg
    height = db.Column(db.Float, default=0)  # in cm
    goal = db.Column(db.String(200), default='Build Muscle')

    achievements = db.relationship('Achievement', backref='user', lazy=True, cascade='all, delete-orphan')
    sessions = db.relationship('TrainingSession', backref='user', lazy=True, cascade='all, delete-orphan')
    photos = db.relationship('Photo', backref='user', lazy=True, cascade='all, delete-orphan')
    measurements = db.relationship('BodyMeasurement', backref='user', lazy=True, cascade='all, delete-orphan')
    personal_records = db.relationship('PersonalRecord', backref='user', lazy=True, cascade='all, delete-orphan')
    nutrition = db.relationship('NutritionEntry', backref='user', lazy=True, cascade='all, delete-orphan')

class TrainingSession(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    exercise_name = db.Column(db.String(120), nullable=False)
    weight = db.Column(db.Float, nullable=False)
    reps = db.Column(db.Integer, nullable=False)
    sets = db.Column(db.Integer, nullable=False)
    calories_burned = db.Column(db.Float, default=0)
    date = db.Column(db.DateTime, default=datetime.utcnow)

class Achievement(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    title = db.Column(db.String(120), nullable=False)
    description = db.Column(db.String(255), nullable=False)
    icon = db.Column(db.String(50), nullable=False)
    date = db.Column(db.DateTime, default=datetime.utcnow)

class Photo(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    filename = db.Column(db.String(255), nullable=False)
    date = db.Column(db.DateTime, default=datetime.utcnow)

class BodyMeasurement(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    date = db.Column(db.DateTime, default=datetime.utcnow)
    weight = db.Column(db.Float, nullable=False)  # kg
    chest = db.Column(db.Float, default=0)  # cm
    waist = db.Column(db.Float, default=0)  # cm
    biceps = db.Column(db.Float, default=0)  # cm
    thighs = db.Column(db.Float, default=0)  # cm
    body_fat = db.Column(db.Float, default=0)  # percentage

class PersonalRecord(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    exercise_name = db.Column(db.String(120), nullable=False)
    weight = db.Column(db.Float, nullable=False)
    reps = db.Column(db.Integer, default=1)
    date = db.Column(db.DateTime, default=datetime.utcnow)

class NutritionEntry(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    date = db.Column(db.DateTime, default=datetime.utcnow)
    meal_name = db.Column(db.String(200), nullable=False)
    calories = db.Column(db.Float, default=0)
    protein = db.Column(db.Float, default=0)  # grams
    carbs = db.Column(db.Float, default=0)    # grams
    fat = db.Column(db.Float, default=0)      # grams

class TrainingPlan(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    description = db.Column(db.String(500), nullable=False)
    difficulty = db.Column(db.String(20), nullable=False)
    exercises = db.Column(db.String(1000), nullable=False)  # JSON string

# Login decorator
def login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return redirect(url_for('login'))
        return f(*args, **kwargs)
    return decorated_function

def get_request_data():
    """Support both JSON and HTML form submissions."""
    data = request.get_json(silent=True)
    if isinstance(data, dict):
        return data
    return request.form.to_dict()

# Routes
@app.route('/')
def index():
    return render_template('index.html')

@app.route('/register', methods=['GET', 'POST'])
def register():
    if request.method == 'POST':
        data = get_request_data()
        username = (data.get('username') or '').strip()
        email = (data.get('email') or '').strip().lower()
        password = data.get('password') or ''
        
        if not username or not email or not password:
            return jsonify({'error': 'Username, email, and password are required'}), 400
        
        if User.query.filter_by(username=username).first():
            return jsonify({'error': 'Username already exists'}), 400
        
        if User.query.filter_by(email=email).first():
            return jsonify({'error': 'Email already exists'}), 400
        
        user = User(
            username=username,
            email=email,
            password=generate_password_hash(password)
        )
        db.session.add(user)
        db.session.commit()
        
        return jsonify({'message': 'Registration successful'}), 201
    
    return render_template('register.html')

@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        data = get_request_data()
        username = (data.get('username') or '').strip()
        password = data.get('password') or ''
        
        if not username or not password:
            return jsonify({'error': 'Username and password are required'}), 400

        user = User.query.filter_by(username=username).first()

        if user and check_password_hash(user.password, password):
            session.permanent = True
            session['user_id'] = user.id
            session['username'] = user.username
            db.session.commit()
            return jsonify({'message': 'Login successful', 'redirect': '/dashboard'}), 200

        return jsonify({'error': 'Invalid username or password'}), 401

    return render_template('login.html')

@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('index'))

@app.route('/dashboard')
@login_required
def dashboard():
    user = User.query.get(session['user_id'])
    return render_template('dashboard.html', user=user)

@app.route('/api/training-session', methods=['POST'])
@login_required
def add_training_session():
    data = request.get_json()
    user = User.query.get(session['user_id'])
    
    session_obj = TrainingSession(
        user_id=session['user_id'],
        exercise_name=data.get('exercise_name'),
        weight=float(data.get('weight')),
        reps=int(data.get('reps')),
        sets=int(data.get('sets')),
        calories_burned=float(data.get('calories_burned', 0))
    )
    
    db.session.add(session_obj)
    
    # Update total weight lifted
    total_weight = float(data.get('weight')) * int(data.get('reps')) * int(data.get('sets'))
    user.total_weight_lifted += total_weight
    
    # Check for achievements
    check_achievements(user, total_weight)
    
    db.session.commit()
    
    return jsonify({'message': 'Training session added successfully'}), 201

def check_achievements(user, weight_lifted):
    achievements_list = [
        (10000, 'Gym Novice', 'Lifted 10,000 kg total', '🎖️'),
        (50000, 'Gym Warrior', 'Lifted 50,000 kg total', '⚔️'),
        (100000, 'Lifting Legend', 'Lifted 100,000 kg total', '👑'),
        (250000, 'Superhuman', 'Lifted 250,000 kg total', '💪'),
    ]
    
    for threshold, title, description, icon in achievements_list:
        if user.total_weight_lifted >= threshold:
            if not Achievement.query.filter_by(user_id=user.id, title=title).first():
                achievement = Achievement(
                    user_id=user.id,
                    title=title,
                    description=description,
                    icon=icon
                )
                db.session.add(achievement)

@app.route('/api/achievements')
@login_required
def get_achievements():
    user = User.query.get(session['user_id'])
    achievements = Achievement.query.filter_by(user_id=session['user_id']).all()
    
    return jsonify({
        'achievements': [
            {
                'id': a.id,
                'title': a.title,
                'description': a.description,
                'icon': a.icon,
                'date': a.date.strftime('%Y-%m-%d')
            } for a in achievements
        ],
        'total_weight': user.total_weight_lifted
    }), 200

@app.route('/api/upload-photo', methods=['POST'])
@login_required
def upload_photo():
    if 'photo' not in request.files:
        return jsonify({'error': 'No photo provided'}), 400
    
    file = request.files['photo']
    if file.filename == '':
        return jsonify({'error': 'No file selected'}), 400
    
    if file:
        filename = secure_filename(file.filename)
        timestamp = datetime.utcnow().strftime('%Y%m%d_%H%M%S_')
        filename = timestamp + filename
        file.save(os.path.join(app.config['UPLOAD_FOLDER'], filename))
        
        photo = Photo(user_id=session['user_id'], filename=filename)
        db.session.add(photo)
        db.session.commit()
        
        return jsonify({'message': 'Photo uploaded successfully', 'filename': filename}), 201
    
    return jsonify({'error': 'Failed to upload photo'}), 400

@app.route('/api/photos')
@login_required
def get_photos():
    photos = Photo.query.filter_by(user_id=session['user_id']).all()
    return jsonify({
        'photos': [
            {
                'id': p.id,
                'filename': p.filename,
                'date': p.date.strftime('%Y-%m-%d'),
                'url': f'/static/uploads/{p.filename}'
            } for p in photos
        ]
    }), 200

@app.route('/api/training-plans')
def get_training_plans():
    plans = [
        {
            'id': 1,
            'name': 'Beginner Full Body',
            'description': 'Perfect for beginners starting their fitness journey',
            'difficulty': 'Easy',
            'exercises': ['Squats', 'Push-ups', 'Rows', 'Bench Press']
        },
        {
            'id': 2,
            'name': 'Intermediate Strength',
            'description': 'Build strength with compound movements',
            'difficulty': 'Medium',
            'exercises': ['Deadlifts', 'Squats', 'Bench Press', 'Rows', 'Overhead Press']
        },
        {
            'id': 3,
            'name': 'Advanced Hypertrophy',
            'description': 'Maximize muscle growth with volume training',
            'difficulty': 'Hard',
            'exercises': ['Bench Press', 'Incline Press', 'Flies', 'Cable Rows', 'Leg Press', 'Extensions']
        },
        {
            'id': 4,
            'name': 'Cardio & Core',
            'description': 'Improve endurance and core strength',
            'difficulty': 'Medium',
            'exercises': ['Running', 'Planks', 'Crunches', 'Burpees', 'Mountain Climbers']
        }
    ]
    return jsonify({'plans': plans}), 200

@app.route('/api/sessions')
@login_required
def get_sessions():
    sessions = TrainingSession.query.filter_by(user_id=session['user_id']).all()
    return jsonify({
        'sessions': [
            {
                'id': s.id,
                'exercise_name': s.exercise_name,
                'weight': s.weight,
                'reps': s.reps,
                'sets': s.sets,
                'calories_burned': s.calories_burned,
                'date': s.date.strftime('%Y-%m-%d %H:%M:%S')
            } for s in sessions
        ]
    }), 200

# User Profile
@app.route('/api/profile')
@login_required
def get_profile():
    user = User.query.get(session['user_id'])
    bmi = None
    if user.height > 0 and user.weight > 0:
        height_m = user.height / 100
        bmi = user.weight / (height_m ** 2)

    return jsonify({
        'username': user.username,
        'email': user.email,
        'age': user.age,
        'weight': user.weight,
        'height': user.height,
        'goal': user.goal,
        'bmi': round(bmi, 1) if bmi else None,
        'total_weight_lifted': user.total_weight_lifted,
        'created_at': user.created_at.strftime('%Y-%m-%d')
    }), 200

@app.route('/api/profile', methods=['PUT'])
@login_required
def update_profile():
    data = request.get_json()
    user = User.query.get(session['user_id'])

    if 'age' in data:
        user.age = int(data['age'])
    if 'weight' in data:
        user.weight = float(data['weight'])
    if 'height' in data:
        user.height = float(data['height'])
    if 'goal' in data:
        user.goal = data['goal']

    db.session.commit()
    return jsonify({'message': 'Profile updated successfully'}), 200

# Body Measurements
@app.route('/api/measurements', methods=['POST'])
@login_required
def add_measurement():
    data = request.get_json()
    measurement = BodyMeasurement(
        user_id=session['user_id'],
        weight=float(data.get('weight', 0)),
        chest=float(data.get('chest', 0)),
        waist=float(data.get('waist', 0)),
        biceps=float(data.get('biceps', 0)),
        thighs=float(data.get('thighs', 0)),
        body_fat=float(data.get('body_fat', 0))
    )
    db.session.add(measurement)
    db.session.commit()
    return jsonify({'message': 'Measurement recorded successfully'}), 201

@app.route('/api/measurements')
@login_required
def get_measurements():
    measurements = BodyMeasurement.query.filter_by(user_id=session['user_id']).all()
    return jsonify({
        'measurements': [
            {
                'id': m.id,
                'date': m.date.strftime('%Y-%m-%d'),
                'weight': m.weight,
                'chest': m.chest,
                'waist': m.waist,
                'biceps': m.biceps,
                'thighs': m.thighs,
                'body_fat': m.body_fat
            } for m in measurements
        ]
    }), 200

# Personal Records
@app.route('/api/personal-records', methods=['POST'])
@login_required
def add_personal_record():
    data = request.get_json()
    user = User.query.get(session['user_id'])

    # Check if PR already exists for this exercise
    existing_pr = PersonalRecord.query.filter_by(
        user_id=session['user_id'],
        exercise_name=data.get('exercise_name')
    ).first()

    if existing_pr:
        if float(data.get('weight')) > existing_pr.weight:
            existing_pr.weight = float(data.get('weight'))
            existing_pr.reps = int(data.get('reps', 1))
            existing_pr.date = datetime.utcnow()
        db.session.commit()
    else:
        pr = PersonalRecord(
            user_id=session['user_id'],
            exercise_name=data.get('exercise_name'),
            weight=float(data.get('weight')),
            reps=int(data.get('reps', 1))
        )
        db.session.add(pr)
        db.session.commit()

    return jsonify({'message': 'Personal record saved'}), 201

@app.route('/api/personal-records')
@login_required
def get_personal_records():
    prs = PersonalRecord.query.filter_by(user_id=session['user_id']).all()
    return jsonify({
        'personal_records': [
            {
                'id': pr.id,
                'exercise_name': pr.exercise_name,
                'weight': pr.weight,
                'reps': pr.reps,
                'date': pr.date.strftime('%Y-%m-%d')
            } for pr in prs
        ]
    }), 200

# Nutrition Tracking
@app.route('/api/nutrition', methods=['POST'])
@login_required
def add_nutrition_entry():
    data = request.get_json()
    nutrition = NutritionEntry(
        user_id=session['user_id'],
        meal_name=data.get('meal_name'),
        calories=float(data.get('calories', 0)),
        protein=float(data.get('protein', 0)),
        carbs=float(data.get('carbs', 0)),
        fat=float(data.get('fat', 0))
    )
    db.session.add(nutrition)
    db.session.commit()
    return jsonify({'message': 'Nutrition entry added successfully'}), 201

@app.route('/api/nutrition')
@login_required
def get_nutrition():
    today = datetime.utcnow().date()
    nutrition = NutritionEntry.query.filter_by(user_id=session['user_id']).filter(
        db.func.date(NutritionEntry.date) == today
    ).all()

    total_calories = sum(n.calories for n in nutrition)
    total_protein = sum(n.protein for n in nutrition)
    total_carbs = sum(n.carbs for n in nutrition)
    total_fat = sum(n.fat for n in nutrition)

    return jsonify({
        'entries': [
            {
                'id': n.id,
                'meal_name': n.meal_name,
                'calories': n.calories,
                'protein': n.protein,
                'carbs': n.carbs,
                'fat': n.fat,
                'date': n.date.strftime('%H:%M')
            } for n in nutrition
        ],
        'totals': {
            'calories': total_calories,
            'protein': total_protein,
            'carbs': total_carbs,
            'fat': total_fat
        }
    }), 200

# Weekly Statistics
@app.route('/api/statistics')
@login_required
def get_statistics():
    from datetime import timedelta

    # Get last 7 days
    today = datetime.utcnow()
    week_ago = today - timedelta(days=7)

    # Daily sessions count
    sessions = TrainingSession.query.filter_by(user_id=session['user_id']).filter(
        TrainingSession.date >= week_ago
    ).all()

    daily_data = {}
    for i in range(7):
        day = (week_ago + timedelta(days=i)).date()
        daily_data[day.strftime('%Y-%m-%d')] = {
            'sessions': 0,
            'calories': 0,
            'weight_lifted': 0
        }

    for s in sessions:
        day_str = s.date.date().strftime('%Y-%m-%d')
        if day_str in daily_data:
            daily_data[day_str]['sessions'] += 1
            daily_data[day_str]['calories'] += s.calories_burned
            daily_data[day_str]['weight_lifted'] += s.weight * s.reps * s.sets

    return jsonify({
        'statistics': daily_data,
        'total_workouts': len(sessions),
        'total_calories': sum(s.calories_burned for s in sessions),
        'avg_daily_workouts': round(len(sessions) / 7, 1)
    }), 200

# Exercise Library
@app.route('/api/exercises')
def get_exercises():
    exercises = {
        'Chest': ['Bench Press', 'Incline Press', 'Dumbbell Flyes', 'Push-ups', 'Cable Crossovers'],
        'Back': ['Deadlifts', 'Rows', 'Pull-ups', 'Lat Pulldowns', 'Reverse Flyes'],
        'Shoulders': ['Overhead Press', 'Lateral Raises', 'Shrugs', 'Reverse Flyes', 'Military Press'],
        'Biceps': ['Barbell Curls', 'Dumbbell Curls', 'Cable Curls', 'Hammer Curls', 'Preacher Curls'],
        'Triceps': ['Tricep Dips', 'Rope Pushdowns', 'Close Grip Press', 'Skull Crushers', 'Overhead Extension'],
        'Legs': ['Squats', 'Leg Press', 'Leg Extensions', 'Leg Curls', 'Lunges', 'Calf Raises'],
        'Core': ['Planks', 'Crunches', 'Leg Raises', 'Russian Twists', 'Ab Wheel Rollouts'],
        'Cardio': ['Treadmill', 'Bike', 'Rowing Machine', 'Elliptical', 'Jump Rope']
    }
    return jsonify({'exercises': exercises}), 200

@app.route('/api/leaderboard/calories')
@login_required
def get_leaderboard_calories():
    users = User.query.all()

    user_calories = []
    for user in users:
        total_calories = sum(s.calories_burned for s in user.sessions)
        if total_calories > 0:
            user_calories.append({
                'username': user.username,
                'total_calories': total_calories,
                'sessions': len(user.sessions),
                'avg_per_session': round(total_calories / len(user.sessions), 1) if user.sessions else 0
            })

    user_calories.sort(key=lambda x: x['total_calories'], reverse=True)

    leaderboard = []
    for rank, data in enumerate(user_calories[:100], 1):
        data['rank'] = rank
        leaderboard.append(data)

    return jsonify({'leaderboard': leaderboard}), 200

@app.route('/api/leaderboard/sessions')
@login_required
def get_leaderboard_sessions():
    users = User.query.all()

    user_sessions = []
    for user in users:
        total_sessions = len(user.sessions)
        if total_sessions > 0:
            user_sessions.append({
                'username': user.username,
                'total_sessions': total_sessions,
                'total_weight': user.total_weight_lifted,
                'total_calories': sum(s.calories_burned for s in user.sessions)
            })

    user_sessions.sort(key=lambda x: x['total_sessions'], reverse=True)

    leaderboard = []
    for rank, data in enumerate(user_sessions[:100], 1):
        data['rank'] = rank
        leaderboard.append(data)

    return jsonify({'leaderboard': leaderboard}), 200

# Leaderboard
@app.route('/api/leaderboard')
@login_required
def get_leaderboard():
    users = User.query.order_by(User.total_weight_lifted.desc()).limit(10).all()

    current_user_rank = None
    current_user = User.query.get(session['user_id'])

    # Get current user's rank
    users_above = User.query.filter(User.total_weight_lifted > current_user.total_weight_lifted).count()
    current_user_rank = users_above + 1

    leaderboard = []
    for idx, user in enumerate(users, 1):
        leaderboard.append({
            'rank': idx,
            'username': user.username,
            'total_weight_lifted': user.total_weight_lifted,
            'achievements': len(user.achievements),
            'is_current_user': user.id == session['user_id']
        })

    return jsonify({
        'leaderboard': leaderboard,
        'current_user_rank': current_user_rank,
        'current_user_weight': current_user.total_weight_lifted
    }), 200

if __name__ == '__main__':
    app.run(debug=True)
