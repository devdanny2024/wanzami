import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:wanzami_mobile_flutter/core/env/app_env.dart';
import 'package:wanzami_mobile_flutter/core/network/api_client.dart';
import 'package:wanzami_mobile_flutter/core/theme/app_theme.dart';
import 'package:wanzami_mobile_flutter/core/widgets/cinema_auth.dart';
import 'package:wanzami_mobile_flutter/core/widgets/cinema_playback_error.dart';
import 'package:wanzami_mobile_flutter/features/auth/data/auth_repository.dart';
import 'package:wanzami_mobile_flutter/features/auth/data/token_store.dart';
import 'package:wanzami_mobile_flutter/features/auth/presentation/auth_controller.dart';
import 'package:wanzami_mobile_flutter/features/auth/presentation/login_page.dart';
import 'package:wanzami_mobile_flutter/features/auth/presentation/register_page.dart';
import 'package:wanzami_mobile_flutter/features/content/data/content_models.dart';
import 'package:wanzami_mobile_flutter/features/content/data/content_repository.dart';
import 'package:wanzami_mobile_flutter/features/home/presentation/home_page.dart';
import 'package:wanzami_mobile_flutter/features/home/presentation/cs_browse_page.dart';
import 'package:wanzami_mobile_flutter/features/profile/data/profile_repository.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUp(() => FlutterSecureStorage.setMockInitialValues({}));
  final env = AppEnv.fromDefines();
  AuthController controller() => AuthController(AuthRepository(
      client: MockClient((_) async => http.Response('{}', 200)),
      env: env,
      tokenStore: TokenStore(const FlutterSecureStorage())));
  Widget host(Widget child, {double textScale = 1}) => MaterialApp(
      theme: AppTheme.dark(),
      home: MediaQuery(
          data: MediaQueryData(textScaler: TextScaler.linear(textScale)),
          child: child));

  test('catalogue uses actual scene art and runtime metadata', () {
    final title = MediaItem.fromJson({
      'id': '170',
      'name': 'The Mountain Holiday',
      'posterUrl': 'https://example.com/poster.jpg',
      'thumbnailUrl': 'https://example.com/still.jpg',
      'runtimeMinutes': 180
    });
    expect(title.title, 'The Mountain Holiday');
    expect(title.bannerUrl, 'assets/images/the-mountain-holiday.webp');
    expect(title.thumbnailUrl, 'https://example.com/poster.jpg');
    expect(title.durationLabel, '3h 0m');
    final futureTitle = MediaItem.fromJson({
      'id': 'new-title',
      'name': 'A new story',
      'posterUrl': 'https://example.com/poster.jpg',
      'thumbnailUrl': 'https://example.com/still.jpg'
    });
    expect(futureTitle.bannerUrl, 'https://example.com/still.jpg');
  });

  test('avatar update does not clear unrelated profile fields', () async {
    late Map<String, dynamic> sent;
    final client = MockClient((request) async {
      sent = jsonDecode(request.body) as Map<String, dynamic>;
      return http.Response('{}', 200);
    });
    final store = TokenStore(const FlutterSecureStorage());
    final auth = AuthRepository(client: client, env: env, tokenStore: store);
    final repo = ProfileRepository(
        apiClient: ApiClient(
            httpClient: client, tokenStore: store, authRepository: auth),
        env: env);
    await repo.updateProfile('42', avatarUrl: '/avatars/wanzami/legend.png');
    expect(sent, {'avatarUrl': '/avatars/wanzami/legend.png'});
  });

  testWidgets('login fits a small screen with larger text and validates email',
      (tester) async {
    tester.view.physicalSize = const Size(320, 740);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final auth = controller();
    await tester.pumpWidget(host(
        LoginPage(
            controller: auth,
            onShowRegister: () {},
            env: env,
            onBrowseAsGuest: () {}),
        textScale: 1.3));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextFormField).first, 'invalid');
    await tester.ensureVisible(find.widgetWithText(FilledButton, 'Sign in'));
    await tester.tap(find.widgetWithText(FilledButton, 'Sign in'));
    await tester.pumpAndSettle();
    expect(find.text('Enter a valid email address'), findsOneWidget);
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox());
    auth.dispose();
  });

  testWidgets(
      'registration guides viewers forward and back without losing details',
      (tester) async {
    final auth = controller();
    await tester.pumpWidget(
        host(RegisterPage(controller: auth, onShowLogin: () {}, env: env)));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextFormField).at(0), 'Ada Obi');
    await tester.enterText(find.byType(TextFormField).at(1), 'ada@example.com');
    await tester.ensureVisible(find.widgetWithText(FilledButton, 'Continue'));
    await tester.tap(find.widgetWithText(FilledButton, 'Continue'));
    await tester.pumpAndSettle();
    expect(find.text('Step 2 of 2'), findsOneWidget);
    expect(find.text('ada@example.com'), findsOneWidget);
    await tester.ensureVisible(find.widgetWithText(TextButton, 'Back'));
    await tester.tap(find.widgetWithText(TextButton, 'Back'));
    await tester.pumpAndSettle();
    expect(find.text('Ada Obi'), findsOneWidget);
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox());
    auth.dispose();
  });

  testWidgets(
      'password remains readable to the user through a visibility control',
      (tester) async {
    final password = TextEditingController(text: 'my password');
    await tester.pumpWidget(host(Scaffold(
        body: CinemaField(
            label: 'Password', controller: password, password: true))));
    expect(
        tester.widget<TextField>(find.byType(TextField)).obscureText, isTrue);
    await tester.tap(find.byTooltip('Show password'));
    await tester.pump();
    expect(
        tester.widget<TextField>(find.byType(TextField)).obscureText, isFalse);
    await tester.pumpWidget(const SizedBox());
    password.dispose();
  });
  testWidgets('home opens the real title identity from its cinematic hero',
      (tester) async {
    tester.view.physicalSize = const Size(320, 800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final repository = _CatalogueFixture();
    MediaItem? opened;
    await tester.pumpWidget(host(Scaffold(
        body: HomePage(
            repository: repository,
            profileId: '',
            onOpen: (item) => opened = item))));
    await tester.pumpAndSettle();
    await tester
        .ensureVisible(find.widgetWithText(FilledButton, 'Explore this story'));
    await tester.tap(find.widgetWithText(FilledButton, 'Explore this story'));
    expect(opened?.id, '167');
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('discovery switches between movies and series and filters genre',
      (tester) async {
    tester.view.physicalSize = const Size(320, 800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(host(Scaffold(
        body: CsBrowsePage(
            repository: _CatalogueFixture(), profileId: '', onOpen: (_) {}))));
    await tester.pumpAndSettle();
    expect(find.text('Ruin'), findsOneWidget);
    await tester.tap(find.text('Series'));
    await tester.pumpAndSettle();
    expect(find.text('Ruin'), findsNothing);
    expect(find.text('A series'), findsOneWidget);
    await tester.tap(find.text('Movies'));
    await tester.pumpAndSettle();
    await tester.drag(find.byType(ListView).first, const Offset(-280, 0));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(ChoiceChip, 'Drama'));
    await tester.pumpAndSettle();
    expect(find.text('Ruin'), findsOneWidget);
    expect(find.text('A comedy'), findsNothing);
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox());
  });
  testWidgets('playback recovery fits landscape and allows retry',
      (tester) async {
    tester.view.physicalSize = const Size(640, 280);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    var retried = false;
    await tester.pumpWidget(host(
        Scaffold(
            body: Stack(children: [
          Positioned.fill(
              child: CinemaPlaybackError(onRetry: () => retried = true)),
          Positioned.fill(
              child: IgnorePointer(child: Container(color: Colors.black26))),
        ])),
        textScale: 1.3));
    await tester.ensureVisible(find.text('Retry playback'));
    await tester.tap(find.text('Retry playback'));
    expect(retried, isTrue);
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox());
  });
}

class _CatalogueFixture extends ContentRepository {
  _CatalogueFixture()
      : super(
            env: AppEnv.fromDefines(),
            apiClient: ApiClient(
                httpClient: MockClient((_) async => http.Response('{}', 200)),
                tokenStore: TokenStore(const FlutterSecureStorage()),
                authRepository: AuthRepository(
                    client: MockClient((_) async => http.Response('{}', 200)),
                    env: AppEnv.fromDefines(),
                    tokenStore: TokenStore(const FlutterSecureStorage()))));
  @override
  Future<List<MediaItem>> fetchTitles({String? profileId}) async => [
        MediaItem(
            id: '167',
            title: 'Ruin',
            description: 'A Nigerian story.',
            type: 'MOVIE',
            thumbnailUrl: '',
            bannerUrl: 'assets/images/ruin-hero.webp',
            genres: ['Drama']),
        MediaItem(
            id: 'test-series',
            title: 'A series',
            description: '',
            type: 'SERIES',
            thumbnailUrl: '',
            bannerUrl: 'assets/images/ruin-hero.webp',
            genres: ['Drama']),
        MediaItem(
            id: 'test-comedy',
            title: 'A comedy',
            description: '',
            type: 'MOVIE',
            thumbnailUrl: '',
            bannerUrl: 'assets/images/ruin-hero.webp',
            genres: ['Comedy']),
      ];
  @override
  Future<List<LiveEvent>> fetchLiveEvents({String? profileId}) async => [];
  @override
  Future<List<ContinueWatchingItem>> fetchContinueWatching(
          {String? profileId}) async =>
      [];
}
