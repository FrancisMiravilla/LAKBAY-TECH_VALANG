import hashlib

from rest_framework.throttling import AnonRateThrottle, SimpleRateThrottle, UserRateThrottle


class LoginIPThrottle(AnonRateThrottle):
    """Login attempts per IP. Generous enough for a class on one museum Wi-Fi."""
    scope = 'login_ip'
    rate = '30/min'


class LoginEmailThrottle(SimpleRateThrottle):
    """Login attempts per account, so one password can't be guessed from many IPs."""
    scope = 'login_email'
    rate = '10/min'

    def get_cache_key(self, request, view):
        email = str(request.data.get('email', '') or '').strip().lower()
        if not email:
            return None
        ident = hashlib.sha256(email.encode()).hexdigest()
        return self.cache_format % {'scope': self.scope, 'ident': ident}


class SignupThrottle(AnonRateThrottle):
    scope = 'signup'
    rate = '60/hour'


class XPAdjustThrottle(UserRateThrottle):
    scope = 'xp_adjust'
    rate = '60/min'
