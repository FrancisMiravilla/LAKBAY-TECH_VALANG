import pytest
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APIClient

from promotions.models import Transaction, Wallet
from qr_scan.models import CulturalSpot, TriviaQuestion

User = get_user_model()


@pytest.fixture(autouse=True)
def clear_throttles():
    cache.clear()
    yield
    cache.clear()


def _client(user=None):
    c = APIClient()
    if user:
        c.force_authenticate(user)
    return c


@pytest.fixture
def admin(db):
    return User.objects.create_user(email='admin@x.com', password='pass12345', role='admin', is_staff=True)


@pytest.fixture
def guide(db):
    return User.objects.create_user(email='guide@x.com', password='pass12345', role='tourist_guide', is_staff=True)


@pytest.fixture
def player(db):
    return User.objects.create_user(email='p@x.com', password='pass12345', in_game_name='P')


@pytest.fixture
def spot(db):
    return CulturalSpot.objects.create(
        name='Fort Pilar', description='d', historical_background='h', cultural_significance='c',
        latitude=6.9, longitude=122.0, feature_types=['qr'],
    )


@pytest.fixture
def question(spot):
    return TriviaQuestion.objects.create(
        spot=spot, question='When?', choices=['a', 'b', 'c', 'd'], correct_index=2,
        explanation='Because c.', status='approved',
    )


# --- Tour guides are staff only for quiz review ---

@pytest.mark.parametrize('method,url', [
    ('get', '/api/auth/users/'),
    ('get', '/api/qr/reports/'),
    ('get', '/api/qr/markers/'),
    ('get', '/api/qr/trivia-questions/'),
    ('post', '/api/qr/spots/'),
    ('post', '/api/qr/video-upload-signature/'),
    ('post', '/api/promotions/coin-bundles/'),
])
def test_guide_blocked_from_admin_endpoints(guide, method, url):
    assert getattr(_client(guide), method)(url, {}, format='json').status_code == 403


def test_guide_cannot_deactivate_users(guide, player):
    res = _client(guide).post(f'/api/auth/users/{player.id}/toggle-status/')
    assert res.status_code == 403
    player.refresh_from_db()
    assert player.is_active


def test_admin_still_allowed(admin, player):
    c = _client(admin)
    assert c.get('/api/auth/users/').status_code == 200
    assert c.get('/api/qr/reports/').status_code == 200
    assert c.get('/api/qr/trivia-questions/').status_code == 200


def test_guide_keeps_quiz_review(guide):
    assert _client(guide).get('/api/qr/trivia-review/').status_code == 200


def test_tourist_cannot_generate_ai_trivia(player, spot):
    assert _client(player).get(f'/api/qr/spots/{spot.id}/ai-trivia/').status_code == 403


# --- Payments simulation ---

def _pending_tx(user):
    return Transaction.objects.create(
        user=user, paymongo_payment_intent_id='pi_1', amount_php=50, coins_to_add=100, status='PENDING',
    )


@override_settings(DEBUG=False, PAYMONGO_SECRET_KEY='sk_live_abc')
def test_simulation_disabled_with_live_keys(player):
    _pending_tx(player)
    res = _client(player).post('/api/promotions/simulate-bundle-payment/', {'payment_intent_id': 'pi_1'})
    assert res.status_code == 403
    assert not Wallet.objects.filter(user=player, balance__gt=0).exists()


@override_settings(DEBUG=False, PAYMONGO_SECRET_KEY='sk_test_abc')
def test_simulation_only_pays_own_transaction(player, admin):
    tx = _pending_tx(admin)
    res = _client(player).post('/api/promotions/simulate-bundle-payment/', {'payment_intent_id': 'pi_1'})
    assert res.status_code == 200 and res.data['coins_added'] == 0
    tx.refresh_from_db()
    assert tx.status == 'PENDING'


@override_settings(DEBUG=False, PAYMONGO_SECRET_KEY='sk_test_abc')
def test_simulation_works_in_test_mode(player):
    _pending_tx(player)
    res = _client(player).post('/api/promotions/simulate-bundle-payment/', {'payment_intent_id': 'pi_1'})
    assert res.data['coins_added'] == 100
    assert Wallet.objects.get(user=player).balance == 100


# --- XP ---

@pytest.mark.parametrize('delta', [999999, 501, -51])
def test_adjust_xp_rejects_large_changes(player, delta):
    res = _client(player).post('/api/auth/adjust-xp/', {'delta': delta}, format='json')
    assert res.status_code == 400
    player.refresh_from_db()
    assert player.xp == 0


@pytest.mark.parametrize('delta', [10, 150, 500])
def test_adjust_xp_allows_real_awards(player, delta):
    res = _client(player).post('/api/auth/adjust-xp/', {'delta': delta}, format='json')
    assert res.status_code == 200 and res.data['xp'] == delta


# --- Login throttle ---

def test_login_is_rate_limited_per_account(player):
    c = _client()
    codes = [
        c.post('/api/auth/login/', {'email': 'p@x.com', 'password': 'wrong'}, format='json').status_code
        for _ in range(11)
    ]
    assert 429 not in codes[:10]
    assert codes[10] == 429


# --- Quiz answers stay on the server ---

def test_trivia_hides_answer(player, spot, question):
    q = _client(player).get(f'/api/qr/spots/{spot.id}/trivia/').data['questions'][0]
    assert 'correct_index' not in q and 'explanation' not in q


def test_trivia_check(player, question):
    c = _client(player)
    url = f'/api/qr/trivia/{question.id}/check/'
    wrong = c.post(url, {'choice_index': 0}, format='json').data
    assert wrong == {'correct': False, 'explanation': ''}
    right = c.post(url, {'choice_index': 2}, format='json').data
    assert right == {'correct': True, 'explanation': 'Because c.'}
    assert c.post(url, {'choice_index': 'x'}, format='json').status_code == 400


def test_old_gemini_route_removed(db):
    assert _client().post('/api/quiz/generate/', {}).status_code == 404


# --- Only reviewer-approved trivia reaches tourists ---

def test_unapproved_trivia_never_served(player, spot):
    for status in ('pending', 'rejected'):
        TriviaQuestion.objects.create(
            spot=spot, question=f'{status}?', choices=['a', 'b', 'c', 'd'], correct_index=0, status=status,
        )
    res = _client(player).get(f'/api/qr/spots/{spot.id}/trivia/')
    assert res.status_code == 200
    assert res.data['questions'] == []


def test_approved_trivia_served_alone(player, spot, question):
    TriviaQuestion.objects.create(
        spot=spot, question='pending?', choices=['a', 'b', 'c', 'd'], correct_index=0, status='pending',
    )
    res = _client(player).get(f'/api/qr/spots/{spot.id}/trivia/')
    assert [q['id'] for q in res.data['questions']] == [question.id]


# --- Promotion owner details are for admins only ---

def _promotion(owner, status='PUBLISHED'):
    from promotions.models import UserPromotion
    return UserPromotion.objects.create(user=owner, spot_name='Seafood Place', description='d', status=status)


def test_admin_sees_promotion_owner(admin, player):
    promo = _promotion(player, status='PENDING_REVIEW')
    res = _client(admin).get(f'/api/promotions/promotions/{promo.id}/')
    assert res.status_code == 200
    assert res.data['owner']['email'] == player.email
    assert res.data['owner']['in_game_name'] == 'P'


def test_public_promotion_list_hides_owner(player, guide):
    _promotion(player)
    viewer = User.objects.create_user(email='v@x.com', password='pass12345', in_game_name='V')
    res = _client(viewer).get('/api/promotions/published/')
    assert res.status_code == 200
    items = res.data['results'] if isinstance(res.data, dict) else res.data
    assert items, 'published promotion should be listed'
    assert all(item.get('owner') is None for item in items)
    assert player.email not in str(res.data)
