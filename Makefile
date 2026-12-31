setup:
	pip install -r requirements.txt
run:
	uvicorn web.app:app --reload
test:
	python -m pytest -q
score:
	python -m sundew.evaluate && python -m sundew.report
score-ai:
	python -m sundew.evaluate --ai && python -m sundew.report
sources:
	python -m sundew.fetch
brand:
	python -m web.brand
.PHONY: setup run test score score-ai sources brand
