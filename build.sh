#!/usr/bin/env bash
# Render build step. Exit on first error.
set -o errexit

pip install -r requirements.txt
python manage.py collectstatic --no-input
