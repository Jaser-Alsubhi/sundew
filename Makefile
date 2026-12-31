setup:
	pip install -r requirements.txt
	python -m loophole.fetch
run:
	uvicorn web.app:app --reload
test:
	python -m pytest -q
score:
	python -m loophole.evaluate
