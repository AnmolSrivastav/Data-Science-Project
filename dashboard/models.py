from django.db import models

class ChartData(models.Model):
    id = models.BigAutoField(primary_key=True)  # Explicit primary key
    category = models.CharField(max_length=100)  # Example: Product Name, Region, etc.
    value = models.FloatField()                  # Example: Sales, Counts, Percentages, etc.

    def __str__(self):
        return f"{self.category}: {self.value}"

class Grant(models.Model):
    GrantNumber = models.CharField(max_length=50, blank=True, null=True)
    AmountGrantedAllSets = models.DecimalField(max_digits=15, decimal_places=2, blank=True, null=True)
    GrantStartDate = models.DateField(blank=True, null=True)
    GrantEndDate = models.DateField(blank=True, null=True)
    Title = models.CharField(max_length=255, blank=True, null=True)
    TitleEnglish = models.CharField(max_length=255, blank=True, null=True)
    CallDecisionYear = models.IntegerField(blank=True, null=True)
    MainDiscipline = models.CharField(max_length=100, blank=True, null=True)
    # Changed PersonNumber from IntegerField to CharField
    PersonNumber = models.CharField(max_length=50, blank=True, null=True)
    FullName = models.CharField(max_length=255, blank=True, null=True)
    Gender = models.CharField(max_length=10, blank=True, null=True)
    Institute = models.CharField(max_length=255, blank=True, null=True)

    def __str__(self):
        return f"{self.GrantNumber} - {self.Title}"
