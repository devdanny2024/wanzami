import 'dart:async';
import 'dart:io' show Platform;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:sign_in_with_apple/sign_in_with_apple.dart';

import '../../../core/env/app_env.dart';
import '../../../core/platform/ios_web_auth.dart';
import '../../../core/theme/callsheet_tokens.dart';
import '../../../core/widgets/callsheet_kit.dart';
import '../../../core/widgets/cinema_identity.dart';
import '../../../core/widgets/cinema_auth.dart';
import 'auth_controller.dart';

/// Login — "crew sign-in", FORM W-01 on the call sheet.
class LoginPage extends StatefulWidget {
  const LoginPage({
    super.key,
    required this.controller,
    required this.onShowRegister,
    required this.env,
    this.onBrowseAsGuest,
  });

  final AuthController controller;
  final VoidCallback onShowRegister;
  final AppEnv env;
  final VoidCallback? onBrowseAsGuest;

  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage> {
  final _form = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();

  Future<void> _forgotPassword() async {
    final c = TextEditingController(text: _email.text.trim());
    final email = await showDialog<String>(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: CsTokens.paper,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text('Reset your password', style: CsTokens.display(size: 24)),
        content: TextField(
          controller: c,
          keyboardType: TextInputType.emailAddress,
          style: const TextStyle(color: CsTokens.ink),
          cursorColor: CsTokens.ink,
          decoration: InputDecoration(
            hintText: 'Enter your email',
            hintStyle: const TextStyle(color: CsTokens.mutedInk),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: CsTokens.side(2),
            ),
            focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: CsTokens.side(2.5),
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text('CANCEL',
                style: CsTokens.mono(size: 12, color: CsTokens.mutedInk)),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, c.text.trim()),
            child: Text('SEND LINK',
                style: CsTokens.mono(
                    size: 12, color: CsTokens.rust, weight: FontWeight.w700)),
          ),
        ],
      ),
    );

    if (email == null || email.isEmpty) return;

    await widget.controller.forgotPassword(email);
    if (!mounted) return;

    if (widget.controller.status == AuthStatus.error) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
            content: Text(widget.controller.errorMessage ??
                'Unable to send reset email')),
      );
      return;
    }

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
          content: Text(
              'If that account exists, reset instructions were sent to $email.')),
    );
  }

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _startGoogleSignin() async {
    if (Platform.isIOS) {
      await _startGoogleSigninWeb();
    } else {
      await _startGoogleSigninNative();
    }
  }

  // iOS: use ASWebAuthenticationSession via native channel.
  // Google redirects to the backend HTTPS bridge which forwards code+state
  // back to the wanzami:// scheme captured by ASWebAuthenticationSession.
  Future<void> _startGoogleSigninWeb() async {
    const callbackUri =
        'https://api.wanzami.tv/api/auth/google/mobile-callback';
    try {
      final authUrl =
          await widget.controller.getGoogleAuthUrl(redirectUri: callbackUri);
      if (authUrl.isEmpty) throw Exception('Failed to get Google auth URL.');
      final result = await IosWebAuth.authenticate(
        url: authUrl,
        callbackUrlScheme: 'wanzami',
      );
      final uri = Uri.parse(result);
      final error = uri.queryParameters['error'];
      if (error != null && error.isNotEmpty) {
        throw Exception('Google sign-in cancelled or failed.');
      }
      final code = uri.queryParameters['code'];
      final state = uri.queryParameters['state'];
      if (code == null || code.isEmpty) {
        throw Exception('No authorization code received.');
      }
      await widget.controller.loginWithGoogleCode(
        code: code,
        state: state,
        redirectUri: callbackUri,
      );
    } on PlatformException catch (e) {
      if (!mounted) return;
      if (e.code == 'CANCELED') return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Google sign-in failed: ${e.message}')),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Google sign-in failed: $e')),
      );
    }
  }

  Future<void> _startAppleSignin() async {
    try {
      final credential = await SignInWithApple.getAppleIDCredential(
        scopes: [
          AppleIDAuthorizationScopes.email,
          AppleIDAuthorizationScopes.fullName,
        ],
      );
      final identityToken = credential.identityToken;
      if (identityToken == null || identityToken.isEmpty) {
        throw Exception('Apple did not return an identity token.');
      }
      final name = [
        credential.givenName,
        credential.familyName,
      ].where((s) => s != null && s.isNotEmpty).join(' ');

      await widget.controller.loginWithApple(
        identityToken: identityToken,
        name: name.isEmpty ? null : name,
      );
    } on SignInWithAppleAuthorizationException catch (e) {
      if (e.code == AuthorizationErrorCode.canceled) return;
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Apple sign-in failed: ${e.message}')),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Apple sign-in failed: $e')),
      );
    }
  }

  // Android: native Google Sign-In SDK
  Future<void> _startGoogleSigninNative() async {
    final webClientId = widget.env.googleWebClientId;
    try {
      final signIn = GoogleSignIn(
        scopes: const ['email', 'profile', 'openid'],
        serverClientId: webClientId.isEmpty ? null : webClientId,
        forceCodeForRefreshToken: true,
      );
      await signIn.signOut();
      final account = await signIn.signIn();
      if (account == null) return;
      final authCode = account.serverAuthCode;
      if (authCode == null || authCode.isEmpty) {
        throw Exception(
            'Google did not return serverAuthCode for the configured client.');
      }
      await widget.controller.loginWithGoogleAuthCode(authCode);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Google sign-in failed: $e')),
      );
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        body: SafeArea(
            child: AutofillGroup(
                child: Form(
                    key: _form,
                    child: ListView(padding: EdgeInsets.zero, children: [
                      const CinemaWelcome(
                          title: 'Your front row\nto African stories.',
                          subtitle:
                              'Welcome back. Your next great story awaits.'),
                      Padding(
                          padding: const EdgeInsets.fromLTRB(24, 24, 24, 32),
                          child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                CinemaField(
                                    label: 'Email address',
                                    controller: _email,
                                    email: true),
                                const SizedBox(height: 16),
                                CinemaField(
                                    label: 'Password',
                                    controller: _password,
                                    password: true),
                                Align(
                                    alignment: Alignment.centerRight,
                                    child: TextButton(
                                        onPressed: _forgotPassword,
                                        child: const Text('Forgot password?'))),
                                AnimatedBuilder(
                                    animation: widget.controller,
                                    builder: (_, __) {
                                      final loading =
                                          widget.controller.status ==
                                              AuthStatus.loading;
                                      return Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.stretch,
                                          children: [
                                            if (widget.controller.status ==
                                                AuthStatus.error)
                                              Padding(
                                                  padding:
                                                      const EdgeInsets.only(
                                                          bottom: 16),
                                                  child: Text(
                                                      widget.controller
                                                              .errorMessage ??
                                                          'Unable to sign in',
                                                      style: const TextStyle(
                                                          color: Color(
                                                              0xFFFF9A8A)))),
                                            CsButton(
                                                loading
                                                    ? 'Signing in…'
                                                    : 'Sign in',
                                                enabled: !loading,
                                                expand: true, onTap: () {
                                              if (_form.currentState!
                                                  .validate()) {
                                                widget.controller.login(
                                                    _email.text.trim(),
                                                    _password.text);
                                              }
                                            }),
                                          ]);
                                    }),
                                const Padding(
                                    padding: EdgeInsets.symmetric(vertical: 22),
                                    child: Row(children: [
                                      Expanded(child: Divider()),
                                      Padding(
                                          padding: EdgeInsets.symmetric(
                                              horizontal: 16),
                                          child:
                                              Text('or', style: CsTokens.body)),
                                      Expanded(child: Divider())
                                    ])),
                                _CsSocialButton(
                                    label: 'Continue with Google',
                                    icon: const _GoogleMark(),
                                    onTap: _startGoogleSignin),
                                if (Platform.isIOS) ...[
                                  const SizedBox(height: 12),
                                  _CsSocialButton(
                                      label: 'Continue with Apple',
                                      icon: const Icon(Icons.apple,
                                          color: CsTokens.ink),
                                      onTap: _startAppleSignin)
                                ],
                                const SizedBox(height: 18),
                                TextButton(
                                    onPressed: widget.onShowRegister,
                                    child: const Text(
                                        'New to Wanzami? Start your story')),
                                if (widget.onBrowseAsGuest != null)
                                  OutlinedButton(
                                      onPressed: widget.onBrowseAsGuest,
                                      child: const Text(
                                          'Explore the films first')),
                              ])),
                    ])))),
      );
}

class _CsSocialButton extends StatelessWidget {
  const _CsSocialButton({
    required this.label,
    required this.icon,
    required this.onTap,
  });

  final String label;
  final Widget icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: label,
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          constraints: const BoxConstraints(minHeight: CsTokens.touchTarget),
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
          decoration: BoxDecoration(
            color: CsTokens.panel,
            borderRadius: BorderRadius.circular(12),
            border: CsTokens.border(),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              icon,
              const SizedBox(width: 10),
              Flexible(
                  child: Text(
                label,
                style: const TextStyle(
                  color: CsTokens.ink,
                  fontSize: 14,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 0,
                ),
              )),
            ],
          ),
        ),
      ),
    );
  }
}

class _GoogleMark extends StatelessWidget {
  const _GoogleMark();

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 20,
      height: 20,
      child: CustomPaint(painter: _GoogleMarkPainter()),
    );
  }
}

class _GoogleMarkPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    const stroke = 3.0;
    final rect = Offset.zero & size;
    final p = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.round;

    p.color = const Color(0xFF4285F4);
    canvas.drawArc(rect.deflate(stroke / 2), -0.2, 1.7, false, p);
    p.color = const Color(0xFFEA4335);
    canvas.drawArc(rect.deflate(stroke / 2), -2.7, 1.1, false, p);
    p.color = const Color(0xFFFBBC05);
    canvas.drawArc(rect.deflate(stroke / 2), 2.4, 1.2, false, p);
    p.color = const Color(0xFF34A853);
    canvas.drawArc(rect.deflate(stroke / 2), 1.1, 1.2, false, p);

    final bar = Paint()
      ..color = const Color(0xFF4285F4)
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(Offset(size.width * 0.52, size.height * 0.5),
        Offset(size.width * 0.92, size.height * 0.5), bar);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
