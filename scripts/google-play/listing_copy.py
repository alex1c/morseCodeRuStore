# -*- coding: utf-8 -*-
"""Canonical Google Play listing copy for Morse Trainer (10 locales).

Limits verified 2026-12-06 against Play Console Help
https://support.google.com/googleplay/android-developer/answer/9859152
- App name: 30
- Short description: 80
- Full description: 4000

English title is the owner-approved default. Other titles use local CW /
Morse terminology rather than a word-for-word English translation.
"""

from __future__ import annotations

# Locales match in-app / screenshot pack order.
LOCALES = [
	'en',
	'ru',
	'de',
	'es',
	'fr',
	'pt-BR',
	'it',
	'pl',
	'tr',
	'id',
]

# Paste-ready listing fields. Ads disclosure stays in the full description.
LISTINGS: dict[str, dict[str, str]] = {
	'en': {
		'title': 'Morse Code Trainer: Learn CW',
		'short': 'Learn CW by ear: lessons, Koch, Farnsworth, copy, send, translator.',
		'full': (
			'Learn Morse code by ear with a structured CW trainer. Start with '
			'step-by-step lessons, then copy letters, groups, words, and phrases '
			'at the speed you choose.\n\n'
			'Use the Koch method to add one new character after a confident '
			'session. Farnsworth spacing keeps each character at the selected '
			'WPM while stretching the gaps between letters and words. Daily '
			'practice, weak-symbol drills, and confused-pair review help you '
			'keep a steady habit. Statistics show what you already copy well '
			'and what still needs work.\n\n'
			'Send Morse with the on-screen key and check your rhythm. The '
			'translator converts text to Morse and Morse to text, then plays '
			'the signal as sound, vibration, or flashlight. Study Russian '
			'Morse, international Morse, or both. A reference chart stays '
			'one tap away.\n\n'
			'Learning progress stays on this device. No account is required. '
			'Ads and optional analytics from Yandex may appear. You can turn '
			'analytics off and manage ad personalization in Settings.'
		),
	},
	'ru': {
		'title': 'Азбука Морзе: тренажёр CW',
		'short': 'Учите CW на слух: уроки, Кох, Фарнсворт, приём, передача, переводчик.',
		'full': (
			'Изучайте азбуку Морзе на слух в понятном CW-тренажёре. Начните с '
			'пошаговых уроков, затем принимайте буквы, группы, слова и фразы '
			'на выбранной скорости.\n\n'
			'Метод Коха добавляет новый символ после уверенной сессии. '
			'Интервалы Фарнсворта оставляют символ на выбранной скорости WPM '
			'и растягивают паузы между буквами и словами. Тренировка дня, '
			'слабые символы и путающиеся пары помогают заниматься регулярно. '
			'Статистика показывает, что уже получается и что ещё стоит '
			'повторить.\n\n'
			'Передавайте Морзе экранным ключом и проверяйте ритм. Переводчик '
			'переводит текст в Морзе и Морзе в текст, затем воспроизводит '
			'сигнал звуком, вибрацией или фонариком. Можно изучать русскую '
			'азбуку, международную или обе. Справочник всегда под рукой.\n\n'
			'Учебный прогресс хранится на этом устройстве. Аккаунт не нужен. '
			'Могут показываться реклама и необязательная аналитика Яндекса. '
			'Аналитику можно выключить, персонализацию рекламы — настроить.'
		),
	},
	'de': {
		'title': 'Morsecode-Trainer: CW lernen',
		'short': 'CW nach Gehör: Lektionen, Koch, Farnsworth, Hören, Geben, Übersetzer.',
		'full': (
			'Lernen Sie Morsecode nach Gehör mit einem klaren CW-Trainer. '
			'Starten Sie mit schrittweisen Lektionen und nehmen Sie dann '
			'Buchstaben, Gruppen, Wörter und Sätze in Ihrem Tempo auf.\n\n'
			'Die Koch-Methode fügt nach einer sicheren Sitzung ein neues '
			'Zeichen hinzu. Farnsworth-Abstände halten jedes Zeichen auf der '
			'gewählten WPM-Geschwindigkeit und verlängern die Pausen zwischen '
			'Buchstaben und Wörtern. Tagesübung, schwache Zeichen und '
			'Verwechslungspaare helfen beim regelmäßigen Üben. Die Statistik '
			'zeigt, was schon sitzt und was noch Arbeit braucht.\n\n'
			'Geben Sie Morse mit der Bildschirmtaste und prüfen Sie den '
			'Rhythmus. Der Übersetzer wandelt Text in Morse und Morse in Text '
			'und spielt das Signal als Ton, Vibration oder Taschenlampe ab. '
			'Lernen Sie das russische Alphabet, das internationale Alphabet '
			'oder beide. Das Nachschlagewerk bleibt einen Tipp entfernt.\n\n'
			'Der Lernfortschritt bleibt auf diesem Gerät. Ein Konto ist nicht '
			'nötig. Werbung und optionale Yandex-Analysen können erscheinen. '
			'Analysen lassen sich ausschalten, die Personalisierung der '
			'Werbung lässt sich in den Einstellungen steuern.'
		),
	},
	'es': {
		'title': 'Código Morse: aprende CW',
		'short': 'Aprende CW de oído: lecciones, Koch, Farnsworth, copia, envío, traductor.',
		'full': (
			'Aprende el código Morse de oído con un entrenador CW claro. '
			'Empieza con lecciones paso a paso y después copia letras, grupos, '
			'palabras y frases a la velocidad que elijas.\n\n'
			'El método Koch añade un carácter nuevo tras una sesión segura. '
			'El espaciado Farnsworth mantiene cada carácter a la WPM elegida '
			'y alarga las pausas entre letras y palabras. La práctica diaria, '
			'los símbolos débiles y los pares confundidos ayudan a mantener '
			'el hábito. Las estadísticas muestran lo que ya copias bien y lo '
			'que aún debes reforzar.\n\n'
			'Envía Morse con la llave en pantalla y revisa el ritmo. El '
			'traductor convierte texto a Morse y Morse a texto, y reproduce '
			'la señal con sonido, vibración o linterna. Estudia Morse ruso, '
			'Morse internacional o ambos. La tabla de referencia está a un toque.\n\n'
			'El progreso se guarda en este dispositivo. No hace falta una '
			'cuenta. Pueden aparecer anuncios y analítica opcional de Yandex. '
			'Puedes desactivar la analítica y gestionar la personalización de '
			'anuncios en Ajustes.'
		),
	},
	'fr': {
		'title': 'Code Morse : apprendre le CW',
		'short': 'Apprenez le CW à l’oreille : leçons, Koch, Farnsworth, copie, émission.',
		'full': (
			'Apprenez le code Morse à l’oreille avec un entraîneur CW clair. '
			'Commencez par des leçons pas à pas, puis copiez lettres, groupes, '
			'mots et phrases à la vitesse choisie.\n\n'
			'La méthode Koch ajoute un nouveau caractère après une session '
			'sûre. L’espacement Farnsworth garde chaque caractère à la vitesse '
			'WPM choisie et allonge les pauses entre lettres et mots. La '
			'pratique quotidienne, les symboles faibles et les paires '
			'confondues aident à garder le rythme. Les statistiques montrent '
			'ce qui est déjà solide et ce qu’il faut encore travailler.\n\n'
			'Émettez le Morse avec la clé à l’écran et vérifiez le rythme. Le '
			'traducteur convertit le texte en Morse et le Morse en texte, puis '
			'joue le signal en son, vibration ou lampe torche. Étudiez le '
			'Morse russe, le Morse international ou les deux. Le tableau de '
			'référence reste à portée de main.\n\n'
			'La progression reste sur cet appareil. Aucun compte n’est requis. '
			'Des publicités et des analyses Yandex facultatives peuvent '
			'apparaître. Vous pouvez désactiver les analyses et gérer la '
			'personnalisation publicitaire dans les réglages.'
		),
	},
	'pt-BR': {
		'title': 'Código Morse: aprenda CW',
		'short': 'Aprenda CW de ouvido: lições, Koch, Farnsworth, cópia, envio, tradutor.',
		'full': (
			'Aprenda código Morse de ouvido com um treinador CW claro. Comece '
			'com lições passo a passo e depois copie letras, grupos, palavras '
			'e frases na velocidade que escolher.\n\n'
			'O método Koch adiciona um caractere novo após uma sessão segura. '
			'O espaçamento Farnsworth mantém cada caractere na WPM escolhida '
			'e alonga as pausas entre letras e palavras. A prática diária, os '
			'símbolos fracos e os pares confundidos ajudam a manter o hábito. '
			'As estatísticas mostram o que você já copia bem e o que ainda '
			'precisa reforçar.\n\n'
			'Envie Morse com a chave na tela e confira o ritmo. O tradutor '
			'converte texto em Morse e Morse em texto, e reproduz o sinal em '
			'som, vibração ou lanterna. Estude Morse russo, Morse internacional '
			'ou os dois. A tabela de referência fica a um toque.\n\n'
			'O progresso fica neste aparelho. Não é preciso criar conta. '
			'Anúncios e análises opcionais da Yandex podem aparecer. Você pode '
			'desligar as análises e gerenciar a personalização de anúncios em '
			'Configurações.'
		),
	},
	'it': {
		'title': 'Codice Morse: impara il CW',
		'short': 'Impara il CW a orecchio: lezioni, Koch, Farnsworth, copia, invio, traduttore.',
		'full': (
			'Impara il codice Morse a orecchio con un trainer CW chiaro. Inizia '
			'con lezioni passo passo, poi copia lettere, gruppi, parole e frasi '
			'alla velocità che scegli.\n\n'
			'Il metodo Koch aggiunge un nuovo carattere dopo una sessione sicura. '
			'La spaziatura Farnsworth tiene ogni carattere alla WPM scelta e '
			'allunga le pause tra lettere e parole. La pratica quotidiana, i '
			'simboli deboli e le coppie confuse aiutano a mantenere l’abitudine. '
			'Le statistiche mostrano cosa copi già bene e cosa va ancora ripassato.\n\n'
			'Invia il Morse con il tasto sullo schermo e controlla il ritmo. Il '
			'traduttore converte testo in Morse e Morse in testo, poi riproduce '
			'il segnale con suono, vibrazione o torcia. Studia il Morse russo, '
			'il Morse internazionale o entrambi. La tabella di riferimento resta '
			'a un tocco.\n\n'
			'I progressi restano su questo dispositivo. Non serve un account. '
			'Possono comparire annunci e analisi facoltative di Yandex. Puoi '
			'disattivare le analisi e gestire la personalizzazione degli annunci '
			'nelle impostazioni.'
		),
	},
	'pl': {
		'title': 'Kod Morse’a: nauka CW',
		'short': 'Ucz się CW ze słuchu: lekcje, Koch, Farnsworth, odbiór, nadawanie, tłumacz.',
		'full': (
			'Ucz się alfabetu Morse’a ze słuchu w przejrzystym trenażerze CW. '
			'Zacznij od lekcji krok po kroku, potem odbieraj litery, grupy, '
			'słowa i zwroty w wybranym tempie.\n\n'
			'Metoda Kocha dodaje nowy znak po pewnej sesji. Odstępy Farnswortha '
			'zostawiają znak na wybranej prędkości WPM i wydłużają przerwy między '
			'literami i słowami. Codzienna praktyka, słabe znaki i mylone pary '
			'pomagają ćwiczyć regularnie. Statystyki pokazują, co już idzie dobrze '
			'i co trzeba jeszcze powtórzyć.\n\n'
			'Nadawaj Morse’a kluczem na ekranie i sprawdzaj rytm. Tłumacz zamienia '
			'tekst na Morse’a i Morse’a na tekst, a potem odtwarza sygnał dźwiękiem, '
			'wibracją albo latarką. Ucz się rosyjskiego Morse’a, międzynarodowego '
			'albo obu. Tablica znaków jest zawsze pod ręką.\n\n'
			'Postępy zostają na tym urządzeniu. Konto nie jest potrzebne. Mogą '
			'pojawić się reklamy i opcjonalna analityka Yandex. Analitykę można '
			'wyłączyć, a personalizację reklam ustawić w ustawieniach.'
		),
	},
	'tr': {
		'title': 'Mors Kodu: CW öğren',
		'short': 'CW’yi kulaktan öğrenin: ders, Koch, Farnsworth, alma, gönderme, çevirmen.',
		'full': (
			'Mors kodunu kulaktan, anlaşılır bir CW eğitmeniyle öğrenin. Adım adım '
			'derslerle başlayın, sonra seçtiğiniz hızda harf, grup, kelime ve '
			'cümle alın.\n\n'
			'Koch yöntemi, emin bir oturumdan sonra yeni bir karakter ekler. '
			'Farnsworth aralığı her karakteri seçilen WPM hızında tutar ve harf '
			've kelime aralarını uzatır. Günlük pratik, zayıf karakterler ve '
			'karıştırılan çiftler düzenli çalışmayı kolaylaştırır. İstatistikler '
			'neyin oturduğunu ve neyin tekrar istediğini gösterir.\n\n'
			'Mors’u ekrandaki anahtarla gönderin ve ritmi kontrol edin. Çevirmen '
			'metni Mors’a, Mors’u metne çevirir; sinyali ses, titreşim veya el '
			'feneriyle çalar. Rus Mors, uluslararası Mors veya ikisini birden '
			'çalışabilirsiniz. Referans tablosu her zaman bir dokunuş uzağınızda.\n\n'
			'İlerleme bu cihazda kalır. Hesap gerekmez. Yandex reklamları ve '
			'isteğe bağlı analizler görünebilir. Analizleri kapatabilir, reklam '
			'kişiselleştirmesini Ayarlar’dan yönetebilirsiniz.'
		),
	},
	'id': {
		'title': 'Kode Morse: Belajar CW',
		'short': 'Belajar CW dari telinga: pelajaran, Koch, Farnsworth, salin, kirim, penerjemah.',
		'full': (
			'Pelajari kode Morse dari telinga dengan pelatih CW yang jelas. Mulai '
			'dari pelajaran bertahap, lalu salin huruf, grup, kata, dan frasa pada '
			'kecepatan pilihan Anda.\n\n'
			'Metode Koch menambahkan karakter baru setelah sesi yang yakin. Jeda '
			'Farnsworth menjaga setiap karakter pada WPM yang dipilih dan '
			'memperpanjang jeda antarhuruf serta antarkata. Latihan harian, simbol '
			'lemah, dan pasangan yang tertukar membantu menjaga kebiasaan. Statistik '
			'menunjukkan apa yang sudah dikuasai dan apa yang masih perlu diulang.\n\n'
			'Kirim Morse dengan kunci di layar dan periksa ritme. Penerjemah mengubah '
			'teks menjadi Morse dan Morse menjadi teks, lalu memutar sinyal sebagai '
			'suara, getaran, atau senter. Pelajari Morse Rusia, Morse internasional, '
			'atau keduanya. Tabel referensi selalu siap dibuka.\n\n'
			'Kemajuan belajar tersimpan di perangkat ini. Akun tidak diperlukan. '
			'Iklan dan analitik opsional Yandex dapat muncul. Analitik dapat dimatikan '
			'dan personalisasi iklan diatur di Pengaturan.'
		),
	},
}

# Qualitative keyword targets (not measured volumes).
KEYWORDS: dict[str, dict[str, list[str]]] = {
	'en': {
		'primary': [
			'morse code trainer',
			'learn cw',
			'morse code',
			'cw trainer',
		],
		'secondary': [
			'koch method',
			'farnsworth',
			'copy morse by ear',
			'morse translator',
			'daily morse practice',
		],
	},
	'ru': {
		'primary': [
			'азбука морзе',
			'тренажёр морзе',
			'учить азбуку морзе',
			'cw',
		],
		'secondary': [
			'метод коха',
			'фарнсворт',
			'приём на слух',
			'переводчик морзе',
			'тренировка дня',
		],
	},
	'de': {
		'primary': [
			'morsecode trainer',
			'cw lernen',
			'morsecode',
			'morsealphabet',
		],
		'secondary': [
			'koch-methode',
			'farnsworth',
			'morsen hören',
			'morse übersetzer',
			'tagesübung',
		],
	},
	'es': {
		'primary': [
			'código morse',
			'aprender cw',
			'entrenador morse',
			'código morse trainer',
		],
		'secondary': [
			'método koch',
			'farnsworth',
			'copiar morse',
			'traductor morse',
			'práctica diaria',
		],
	},
	'fr': {
		'primary': [
			'code morse',
			'apprendre le cw',
			'entraîneur morse',
			'alphabet morse',
		],
		'secondary': [
			'méthode koch',
			'farnsworth',
			'copie à l’oreille',
			'traducteur morse',
			'pratique quotidienne',
		],
	},
	'pt-BR': {
		'primary': [
			'código morse',
			'aprender cw',
			'treinador morse',
			'código morse treino',
		],
		'secondary': [
			'método koch',
			'farnsworth',
			'copiar morse',
			'tradutor morse',
			'prática diária',
		],
	},
	'it': {
		'primary': [
			'codice morse',
			'imparare cw',
			'trainer morse',
			'alfabeto morse',
		],
		'secondary': [
			'metodo koch',
			'farnsworth',
			'copiare a orecchio',
			'traduttore morse',
			'pratica quotidiana',
		],
	},
	'pl': {
		'primary': [
			'alfabet morse’a',
			'nauka cw',
			'trenażer morse’a',
			'kod morse’a',
		],
		'secondary': [
			'metoda kocha',
			'farnsworth',
			'odbiór na słuch',
			'tłumacz morse’a',
			'codzienna praktyka',
		],
	},
	'tr': {
		'primary': [
			'mors kodu',
			'cw öğren',
			'mors eğitmeni',
			'mors alfabesi',
		],
		'secondary': [
			'koch yöntemi',
			'farnsworth',
			'kulaktan alma',
			'mors çevirmen',
			'günlük pratik',
		],
	},
	'id': {
		'primary': [
			'kode morse',
			'belajar cw',
			'pelatih morse',
			'alfabet morse',
		],
		'secondary': [
			'metode koch',
			'farnsworth',
			'salin dari telinga',
			'penerjemah morse',
			'latihan harian',
		],
	},
}

# Feature tokens that every locale must actually mention in the full text.
REQUIRED_FULL_TOKENS: dict[str, list[str]] = {
	'en': ['Koch', 'Farnsworth', 'translator', 'Daily', 'Statistics'],
	'ru': ['Коха', 'Фарнсворта', 'Переводчик', 'Тренировка дня', 'Статистика'],
	'de': ['Koch', 'Farnsworth', 'Übersetzer', 'Tagesübung', 'Statistik'],
	'es': ['Koch', 'Farnsworth', 'traductor', 'práctica diaria', 'estadísticas'],
	'fr': ['Koch', 'Farnsworth', 'traducteur', 'quotidienne', 'statistiques'],
	'pt-BR': ['Koch', 'Farnsworth', 'tradutor', 'prática diária', 'estatísticas'],
	'it': ['Koch', 'Farnsworth', 'traduttore', 'quotidiana', 'statistiche'],
	'pl': ['Kocha', 'Farnswortha', 'Tłumacz', 'Codzienna', 'Statystyki'],
	'tr': ['Koch', 'Farnsworth', 'Çevirmen', 'Günlük', 'İstatistikler'],
	'id': ['Koch', 'Farnsworth', 'Penerjemah', 'harian', 'Statistik'],
}
