"""Remembers a finished result for a while, so the same document or question does not wait or spend AI twice.

The result is locked with a key made from the text itself, and the text is not kept. Only someone who sends the very same
words can open it, and everything is gone when the site restarts."""
import base64
import hashlib
import json
import threading
import time
from collections import OrderedDict

from cryptography.fernet import Fernet


class Recall:
    def __init__(self, most: int = 200, life: float = 3600):
        self.most, self.life = most, life
        self._kept: OrderedDict = OrderedDict()
        self._lock = threading.Lock()

    @staticmethod
    def _keys(what: str, text: str) -> tuple[bytes, Fernet]:
        plain = f"{what}\0{' '.join(text.split())}".encode()
        place = hashlib.blake2b(plain, digest_size=20, person=b"sundew place").digest()
        return place, Fernet(base64.urlsafe_b64encode(hashlib.blake2b(plain, digest_size=32, person=b"sundew lock").digest()))

    def get(self, what: str, text: str):
        place, box = self._keys(what, text)
        with self._lock:
            made, locked = self._kept.get(place, (0, b""))
        return json.loads(box.decrypt(locked)) if locked and time.time() - made < self.life else None

    def put(self, what: str, text: str, result) -> None:
        place, box = self._keys(what, text)
        locked = box.encrypt(json.dumps(result, ensure_ascii=False).encode())
        with self._lock:
            self._kept[place] = (time.time(), locked)
            self._kept.move_to_end(place)
            while len(self._kept) > self.most:
                self._kept.popitem(last=False)
