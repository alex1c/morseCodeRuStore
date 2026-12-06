# Руководство владельца: тексты листинга в Google Play Console

Документ для ручной вставки метаданных G3.1.1. Публикация в этом этапе **не** выполняется.

## Официальные лимиты (проверено 2026-12-06)

Источник: [Create and set up your app](https://support.google.com/googleplay/android-developer/answer/9859152)

| Поле в Console | Лимит |
|----------------|-------|
| App name / название | 30 символов |
| Short description / краткое описание | 80 символов |
| Full description / полное описание | 4000 символов |

Лимиты одинаковы для full-width и half-width символов.

## Где вставлять

1. Откройте Play Console → приложение Morse Code Trainer.
2. **Grow users → Store presence → Store listings**.
3. Выберите основной листинг (default language = **English (United States)**).
4. Для каждого языка добавьте перевод / custom translation и вставьте три файла из репозитория.

## Файлы для копирования

Корень: `release-artifacts/google-play/listing/`

| Язык Console | Папка |
|--------------|-------|
| English (United States) | `en/` |
| Русский | `ru/` |
| Deutsch | `de/` |
| Español | `es/` |
| Français | `fr/` |
| Português (Brasil) | `pt-BR/` |
| Italiano | `it/` |
| Polski | `pl/` |
| Türkçe | `tr/` |
| Indonesia | `id/` |

В каждой папке: `title.txt`, `short-description.txt`, `full-description.txt`.

## Порядок действий на язык

1. Откройте `title.txt` и вставьте одну строку в App name.
2. Откройте `short-description.txt` и вставьте в Short description.
3. Откройте `full-description.txt` и вставьте целиком в Full description.
4. Сверьте счётчик символов с `listing-validation.json`.
5. Сохраните черновик. Не отправляйте на проверку без отдельного решения.

## Скриншоты и графика

- Сценарий слотов: `docs/google-play/STORE_ASSET_PLAN.md`.
- Подписи: `scripts/google-play/captions.json`.
- Полная генерация 10×8 кадров и feature graphic **не** выполнялась в G3.1.1.
- Иконку лаунчера не перерисовывать без отдельного решения владельца.

## Категория и теги

- Тип: приложение.
- Категория: **Education**.
- Теги: до 5, только очевидно соответствующие листингу. Не ставить Families.

## Чего нельзя писать вручную

- «Без рекламы», «#1», «лучшее приложение», выдуманные отзывы, установки и награды.
- USB-ключ / paddle, QSO-генератор, микрофонный декодер, head copy.

## Проверка перед сохранением

```text
python scripts/google-play/validate_listing_metadata.py
```

Ожидается `"overall_ok": true`.
