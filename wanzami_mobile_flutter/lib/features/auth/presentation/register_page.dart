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

/// Register — "new crew", FORM W-02 on the call sheet.
class RegisterPage extends StatefulWidget {
  const RegisterPage({
    super.key,
    required this.controller,
    required this.onShowLogin,
    required this.env,
  });

  final AuthController controller;
  final VoidCallback onShowLogin;
  final AppEnv env;

  @override
  State<RegisterPage> createState() => _RegisterPageState();
}

class _RegisterPageState extends State<RegisterPage> {
  int _step = 0;
  final _name = TextEditingController();
  final _form = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();

  Future<void> _startGoogleSignup() async {
    if (Platform.isIOS) {
      await _startGoogleSignupWeb();
    } else {
      await _startGoogleSignupNative();
    }
  }

  Future<void> _startGoogleSignupWeb() async {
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
        throw Exception('Google sign-up cancelled or failed.');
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
        SnackBar(content: Text('Google sign-up failed: ${e.message}')),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Google sign-up failed: $e')),
      );
    }
  }

  Future<void> _startGoogleSignupNative() async {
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
        SnackBar(content: Text('Google sign-up failed: $e')),
      );
    }
  }

  Future<void> _startAppleSignup() async {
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
        SnackBar(content: Text('Apple sign-up failed: ${e.message}')),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Apple sign-up failed: $e')),
      );
    }
  }

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        body: SafeArea(
            child: Form(
                key: _form,
                child: ListView(padding: EdgeInsets.zero, children: [
                  const CinemaWelcome(
                      title: 'Every great story\nstarts somewhere.',
                      subtitle: 'Make yourself at home. This is your cinema.'),
                  Padding(
                      padding: const EdgeInsets.fromLTRB(24, 24, 24, 32),
                      child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Row(children: [
                              for (var i = 0; i < 2; i++)
                                Expanded(
                                    child: Padding(
                                        padding:
                                            const EdgeInsets.only(right: 6),
                                        child: Container(
                                            height: 3,
                                            decoration: BoxDecoration(
                                                color: i <= _step
                                                    ? CsTokens.brand
                                                    : CsTokens.borderColor,
                                                borderRadius:
                                                    BorderRadius.circular(2)))))
                            ]),
                            const SizedBox(height: 18),
                            CsSlug('Step ${_step + 1} of 2'),
                            const SizedBox(height: 8),
                            Text(
                                _step == 0
                                    ? 'First, what should we call you?'
                                    : 'Your seat is waiting.',
                                style: CsTokens.display(size: 24)),
                            const SizedBox(height: 20),
                            if (_step == 0) ...[
                              CinemaField(
                                  label: 'Full name', controller: _name),
                              const SizedBox(height: 16),
                              CinemaField(
                                  label: 'Email address',
                                  controller: _email,
                                  email: true)
                            ] else ...[
                              Text(_email.text.trim(), style: CsTokens.body),
                              const SizedBox(height: 16),
                              CinemaField(
                                  label: 'Password',
                                  controller: _password,
                                  password: true,
                                  minimumPasswordLength: 8),
                              const SizedBox(height: 10),
                              const CsSlug(
                                  'Choose a password with at least 8 characters.')
                            ],
                            const SizedBox(height: 24),
                            AnimatedBuilder(
                                animation: widget.controller,
                                builder: (_, __) {
                                  final loading = widget.controller.status ==
                                      AuthStatus.loading;
                                  return Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.stretch,
                                      children: [
                                        if (widget.controller.status ==
                                            AuthStatus.error)
                                          Padding(
                                              padding: const EdgeInsets.only(
                                                  bottom: 16),
                                              child: Text(
                                                  widget.controller
                                                          .errorMessage ??
                                                      'Unable to create account',
                                                  style: const TextStyle(
                                                      color:
                                                          Color(0xFFFF9A8A)))),
                                        CsButton(
                                            loading
                                                ? 'Creating your account…'
                                                : _step == 0
                                                    ? 'Continue'
                                                    : 'Create my account',
                                            enabled: !loading,
                                            expand: true, onTap: () async {
                                          if (!_form.currentState!.validate()) {
                                            return;
                                          }
                                          if (_step == 0) {
                                            setState(() => _step = 1);
                                            return;
                                          }
                                          await widget.controller.register(
                                              _name.text.trim(),
                                              _email.text.trim(),
                                              _password.text);
                                          if (!context.mounted) return;
                                          if (widget.controller.status !=
                                              AuthStatus.error) {
                                            ScaffoldMessenger.of(context)
                                                .showSnackBar(const SnackBar(
                                                    content: Text(
                                                        'Your account is ready. Check your email to verify it, then sign in.')));
                                            widget.onShowLogin();
                                          }
                                        }),
                                      ]);
                                }),
                            if (_step == 1)
                              TextButton(
                                  onPressed: () => setState(() => _step = 0),
                                  child: const Text('Back')),
                            if (_step == 0) ...[
                              const Padding(
                                  padding: EdgeInsets.symmetric(vertical: 20),
                                  child: Center(child: CsSlug('or join with'))),
                              _CsSocialButton(
                                  label: 'Continue with Google',
                                  icon: const _GoogleMark(),
                                  onTap: _startGoogleSignup),
                              if (Platform.isIOS) ...[
                                const SizedBox(height: 12),
                                _CsSocialButton(
                                    label: 'Continue with Apple',
                                    icon: const Icon(Icons.apple,
                                        color: CsTokens.ink),
                                    onTap: _startAppleSignup)
                              ],
                            ],
                            const SizedBox(height: 16),
                            TextButton(
                                onPressed: widget.onShowLogin,
                                child: const Text(
                                    'Already have an account? Sign in')),
                          ])),
                ]))),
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
