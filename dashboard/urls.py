from django.urls import path
from .views import dashboard_view, get_chart_data, get_nlp_data, get_diversity_data

urlpatterns = [
    path('', dashboard_view, name='dashboard'),
    path('dashboard/api/chart-data', get_chart_data, name='chart-data'),
    path('nlp-data', get_nlp_data, name='nlp-data'),
    path('diversity-data', get_diversity_data, name='diversity-data')

]
