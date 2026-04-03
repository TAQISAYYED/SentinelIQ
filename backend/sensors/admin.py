from django.contrib import admin
from .models import SensorReading, Prediction, MaintenanceReport, Alert, MachineRegistry

@admin.register(SensorReading)
class SensorReadingAdmin(admin.ModelAdmin):
    list_display = ['machine_id', 'temperature', 'pressure', 'vibration', 'timestamp']
    list_filter = ['machine_id']

@admin.register(Prediction)
class PredictionAdmin(admin.ModelAdmin):
    list_display = ['reading', 'status', 'ensemble_probability', 'predicted_failure', 'created_at']
    list_filter = ['status', 'predicted_failure']

@admin.register(MaintenanceReport)
class ReportAdmin(admin.ModelAdmin):
    list_display = ['prediction', 'email_sent', 'created_at']

@admin.register(Alert)
class AlertAdmin(admin.ModelAdmin):
    list_display = ['prediction', 'severity', 'is_resolved', 'created_at']
    list_filter = ['severity', 'is_resolved']


@admin.register(MachineRegistry)
class MachineRegistryAdmin(admin.ModelAdmin):
    list_display = ['machine_id', 'user', 'created_at']
    list_filter = ['created_at']
    search_fields = ['machine_id', 'user__username', 'user__email']
