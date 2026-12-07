# Ювелирная академия (открытая версия)

Портал дистанционного обучения и справочник для ювелирных стилистов без регистрации, пароля и серверной синхронизации. Весь прогресс хранится локально в браузере пользователя (`localStorage`).

## Структура

- `portal/` — исходники портала, курсов, баз знаний и интерактивных тренажёров
- `site/` — конфигурация PWA (`manifest.json`, `sw.js`, `icons/`), `config.js` и скрипт сборки `build_dist.py`
- `docs/` — готовый статический сайт без шифрования (готов для локального просмотра или публикации на GitHub Pages)

## Локальный просмотр

```bash
python3 -m http.server -d docs 8080
```

Затем откройте в браузере `http://localhost:8080/`.

## Пересборка после правок

```bash
python3 portal/build.py
node --check .build-check.js
python3 site/build_dist.py
```

## Публикация на GitHub Pages

1. Создайте новый пустой репозиторий на GitHub (например, `jewelry-academy`).
2. Привяжите его и отправьте ветку `main`:
   ```bash
   git remote add origin https://github.com/<USER>/<REPO>.git
   git push -u origin main
   ```
3. В настройках репозитория (**Settings → Pages**) выберите публикацию из **GitHub Actions** (готовый workflow уже в `.github/workflows/pages.yml`) либо **Deploy from a branch → `main` / `/docs`**.
