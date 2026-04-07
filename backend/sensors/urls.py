from django.urls import path
from . import views

urlpatterns = [
    # ── AUTH ─────────────────────────────
    path('auth/register/', views.register, name='register'),
    path('auth/login/', views.login_view, name='login'),
    path('auth/forgot-password/', views.forgot_password, name='forgot-password'),
    path('auth/reset-password/', views.reset_password, name='reset-password'),
    path('auth/me/', views.me, name='me'),

    # ── PREDICTION ───────────────────────
    path('predict/', views.predict_view, name='predict'),

    # ── DATA APIs ────────────────────────
    path('history/', views.history, name='history'),
    path('alerts/', views.alerts, name='alerts'),
    path('machines/', views.machines, name='machines'),
    path('timeline/', views.timeline, name='timeline'),
    path('kpi/', views.kpi_stats, name='kpi'),
    path('report/<str:pk>/', views.report_detail, name='report-detail'),
    path('report/<str:pk>/download/', views.report_download, name='report-download'),
    path('report/<str:pk>/email/', views.report_email, name='report-email'),
]
