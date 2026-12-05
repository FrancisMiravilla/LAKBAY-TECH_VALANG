from django.contrib import admin
from django.http import JsonResponse
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from qr_scan.views import model_viewer_page

def health(request):
    return JsonResponse({'status': 'ok'})


urlpatterns = [
    path('api/health/', health, name='health'),
    path('api/auth/', include('accounts.urls')),
    path('api/qr/', include('qr_scan.urls')),
    path('api/promotions/', include('promotions.urls')),
    path('model-viewer/', model_viewer_page, name='model_viewer'),
]

# Django's own admin page. Set DJANGO_ADMIN_URL to a hard-to-guess path
# (e.g. 'manage-8f3k2/'), or to an empty value to turn it off.
if settings.DJANGO_ADMIN_URL:
    urlpatterns.append(path(settings.DJANGO_ADMIN_URL, admin.site.urls))

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
