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
import 'package:wanzami_mobile_flutter/features/auth/data/auth_repository.dart';
import 'package:wanzami_mobile_flutter/features/auth/data/token_store.dart';
import 'package:wanzami_mobile_flutter/features/auth/presentation/auth_controller.dart';
import 'package:wanzami_mobile_flutter/features/auth/presentation/login_page.dart';
import 'package:wanzami_mobile_flutter/features/auth/presentation/register_page.dart';
import 'package:wanzami_mobile_flutter/features/content/data/content_models.dart';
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
}
