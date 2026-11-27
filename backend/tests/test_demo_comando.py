from app.scripts import demo


def test_usa_el_database_url_del_env_si_la_terminal_tiene_otro(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "postgresql+psycopg://u:p@localhost:5433/db")
    avisos = demo._corregir_variables({"DATABASE_URL": "postgresql+psycopg://u:p@127.0.0.1:5433/db"})
    import os
    assert os.environ["DATABASE_URL"].startswith("postgresql+psycopg://u:p@127.0.0.1")
    assert len(avisos) == 1 and "unset DATABASE_URL" in avisos[0]


def test_no_avisa_si_coinciden(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "x")
    assert demo._corregir_variables({"DATABASE_URL": "x"}) == []
