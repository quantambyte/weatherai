from django.urls import path

from . import views

urlpatterns = [
    path("", views.index, name="index"),
    path("api/geocode", views.api_geocode, name="api_geocode"),
    path("api/weather", views.api_weather, name="api_weather"),
]
