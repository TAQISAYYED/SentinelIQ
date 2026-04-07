from django.db import models
from django.contrib.auth.models import User
import uuid

class SensorReading(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    timestamp = models.DateTimeField(auto_now_add=True)
    machine_id = models.CharField(max_length=50)
    temperature = models.FloatField()
    pressure = models.FloatField()
    vibration = models.FloatField()
    flow_rate = models.FloatField()
    humidity = models.FloatField()
    class Meta:
        ordering = ['-timestamp']

class Prediction(models.Model):
    STATUS_CHOICES = [('healthy','Healthy'),('warning','Warning'),('critical','Critical')]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    reading = models.OneToOneField(SensorReading, on_delete=models.CASCADE, related_name='prediction')
    rf_probability = models.FloatField()
    xgb_probability = models.FloatField()
    ensemble_probability = models.FloatField()
    predicted_failure = models.BooleanField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='healthy')
    feature_importance = models.JSONField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    class Meta:
        ordering = ['-created_at']

class MaintenanceReport(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    prediction = models.OneToOneField(Prediction, on_delete=models.CASCADE, related_name='report')
    root_cause = models.TextField()
    recommended_action = models.TextField()
    scheduled_maintenance = models.DateTimeField(null=True, blank=True)
    full_report = models.TextField()
    pdf_file_path = models.CharField(max_length=500, blank=True, default='')
    email_sent = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

class Alert(models.Model):
    SEVERITY = [('low','Low'),('medium','Medium'),('high','High'),('critical','Critical')]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    prediction = models.OneToOneField(Prediction, on_delete=models.CASCADE, related_name='alert')
    severity = models.CharField(max_length=20, choices=SEVERITY, default='medium')
    message = models.TextField()
    is_resolved = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    class Meta:
        ordering = ['-created_at']

class PasswordResetToken(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    token = models.UUIDField(default=uuid.uuid4, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    used = models.BooleanField(default=False)
    def is_valid(self):
        from django.utils import timezone
        from datetime import timedelta
        return not self.used and (timezone.now() - self.created_at) < timedelta(hours=1)


class MachineRegistry(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='machines')
    machine_id = models.CharField(max_length=50)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['machine_id']
        constraints = [
            models.UniqueConstraint(fields=['user', 'machine_id'], name='uniq_user_machine_registry'),
        ]
