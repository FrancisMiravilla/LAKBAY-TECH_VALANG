from rest_framework.permissions import BasePermission

GUIDE_ROLE = 'tourist_guide'


def is_admin(user):
    """Staff account that is not a tour guide (guides are staff only for quiz review)."""
    return bool(
        user and user.is_authenticated and user.is_staff
        and getattr(user, 'role', '') != GUIDE_ROLE
    )


def is_reviewer(user):
    """Admin or tour guide."""
    return bool(
        user and user.is_authenticated
        and (user.is_staff or getattr(user, 'role', '') in ('admin', GUIDE_ROLE))
    )


class IsAdminRole(BasePermission):
    message = 'Only administrators can do this.'

    def has_permission(self, request, view):
        return is_admin(request.user)


class IsReviewer(BasePermission):
    message = 'Only administrators and tour guides can do this.'

    def has_permission(self, request, view):
        return is_reviewer(request.user)
