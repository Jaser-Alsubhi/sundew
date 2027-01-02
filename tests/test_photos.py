from sundew import photos


def test_every_test_photo_has_its_words_and_all_four_pictures():
    names = sorted(p.stem for p in photos.PHOTOS.glob("*.txt"))
    assert len(names) == 4
    assert all((photos.PHOTOS / f"{name}-{kind}").stat().st_size > 5000 for name in names for kind in photos.KINDS)


def test_a_missed_word_lowers_the_score():
    assert photos.share("The trial period is 12 months.", "the trial period is 12 months") == 1
    assert photos.share("The trial period is 12 months.", "The trial period is months.") == 5 / 6
    assert photos.share("عقد العمل", "") == 0
