# Подключение Git к Wakapi Teams

Владелец открывает **Репозитории Git** в отчёте команды, выбирает источник и нажимает **Запросить данные Git**. Запрос выполняется при нажатии. Сервис не клонирует код и не записывает изменения в Git.

## Настройка

Администратор установки задаёт источники на сервере в файле `.env` с правами 0600. Используйте одну строку JSON в одинарных кавычках. Ниже примеры с вымышленными значениями. Замените номер команды, адреса, пути и токены. Номер виден в разделе Git. Удалите ненужные подключения.

```dotenv
PUBLIC_REPOSITORY=github:owner/public-repo
GIT_SOURCES='[{"id":"backend","team":7,"provider":"gitlab","instance":"https://git.example.org/gitlab","repo":"group/platform/backend","token":"REPLACE_ME"},{"id":"mobile","team":7,"provider":"bitbucket","repo":"workspace/mobile","email":"bot@example.org","token":"REPLACE_ME"},{"id":"tools","team":7,"provider":"gitea","instance":"https://code.example.org:8443","repo":"org/tools","token":"REPLACE_ME"},{"id":"web","team":7,"provider":"github","repo":"org/site","token":"REPLACE_ME"}]'
```

- `id` — уникальный идентификатор, например `backend-prod`. Значение `default` занято при заданном PUBLIC_REPOSITORY.
- `team` — числовой ID команды. Обязателен для любого токена и собственного инстанса. Без ID доступны только публичные источники стандартных серверов, общие для всех владельцев команд.
- `instance` — корень установки GitLab или Gitea с HTTPS. Допустимы порт и префикс пути. Не добавляйте API-суффикс, логин, параметры или фрагмент. Имя должно разрешаться из контейнера приложения. Для внутреннего центра сертификации настройте доверие к нему в контейнере. Редиректы запрещены.
- `repo` — путь без адреса сервера и окончания .git. GitLab поддерживает вложенные группы.
- `token` — необязательный секрет с минимальными правами чтения только нужных проектов. Не используйте персональные токены с глобальной записью. Секреты доступны администраторам Docker. Не публикуйте .env, вывод docker inspect или полный docker compose config.

| provider | Сервер по умолчанию | Доступ к закрытым проектам |
|---|---|---|
| github | api.github.com | [Fine-grained token](https://docs.github.com/en/rest/pulls/reviews) с чтением Contents и Pull requests |
| gitlab | gitlab.com или свой | [Access token](https://docs.gitlab.com/api/rest/authentication/) с read_api через PRIVATE-TOKEN |
| bitbucket | api.bitbucket.org, Cloud | [API token](https://developer.atlassian.com/cloud/bitbucket/rest/intro/) с email Atlassian для Basic либо access token без email для Bearer. Нужны чтение репозитория и PR |
| gitea | gitea.com или свой | [Access token](https://docs.gitea.com/development/api-usage/) с чтением репозитория и ревью, заголовок Authorization с префиксом token |

В стандартном каталоге проекта примените `docker compose config --quiet`, затем `docker compose up -d --wait`. В каталоге установки с выпусками используйте `docker compose --env-file .env -f current/compose.yaml up -d --wait`. При смене токена пересоздайте приложение, проверьте отчёт и отзовите старый токен у провайдера.

## Данные и ограничения

Веб-сессия владельца позволяет получить список через `GET /api/git?team=7&list=1` и запросить отчёт через `GET /api/git?team=7&days=7&source=backend`. Без source используется PUBLIC_REPOSITORY. Доступ ограничен владельцем и командой, токен выгрузки статистики не даёт доступ к Git. Браузер получает идентификатор, провайдера, хост, путь и агрегаты. Адрес запроса и заголовки авторизации определяет сервер.

За 1–90 дней по UTC+7 учитываются коммиты и созданные за период PR/MR, включая число слитых среди них. Время слияния усредняется по записям с датой слияния. Для пяти последних запросов берётся первый доступный внешний отклик. В GitHub и Gitea это ревью, в GitLab — несистемный комментарий, в Bitbucket Cloud — комментарий, запрос правок или одобрение. Саморевью и распознанные боты пропускаются. Фильтр ботов эвристический.

Запрашивается одна страница на список, до 100 элементов. Сервер может вернуть меньше. Для Bitbucket и Gitea коммиты фильтруются по времени после получения страницы. Предупреждение о частичных данных означает, что ранние события могли не попасть в выборку. Нет фоновой синхронизации и сопоставления авторов с пользователями Wakapi.
