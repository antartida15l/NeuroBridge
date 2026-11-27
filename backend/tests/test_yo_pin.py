def test_yo_indica_si_ya_hay_un_pin(client, registrar):
    h = registrar()
    assert client.get("/auth/yo", headers=h).json()["tiene_pin"] is False
    assert client.put("/auth/pin", json={"pin": "1234", "password": "Clave-larga-123"}, headers=h).status_code in (200, 204)
    assert client.get("/auth/yo", headers=h).json()["tiene_pin"] is True
    