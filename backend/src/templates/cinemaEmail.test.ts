import test from 'node:test';
import assert from 'node:assert/strict';
import nodemailer from 'nodemailer';
import {simpleParser} from 'mailparser';
import {emailUrl,frontendBase} from './cinemaEmail.js';
import {verifyEmailTemplate} from './verifyEmailTemplate.js';
import {resetPasswordTemplate} from './resetPasswordTemplate.js';
import {welcomeEmailTemplate} from './welcomeEmailTemplate.js';
import {adminInviteTemplate,roleLabel} from './adminInviteTemplate.js';
import {buildAccountVerificationReminderEmail} from './accountVerificationReminderTemplate.js';
import {buildPpvThankYouEmail} from './ppvThankYouTemplate.js';
import {buildPpvPendingReminderEmail} from './ppvPendingReminderTemplate.js';
import {buildNewUserPromoEmail} from './newUserPromoTemplate.js';
import {buildPlatformRefreshEmailTemplate} from './platformRefreshEmailTemplate.js';
import {supportTicketEmail,supportReplyEmail} from './supportEmailTemplate.js';
import {emailPlainText,personaliseEmailHtml} from '../utils/emailContent.js';
const name='<img src=x onerror="boom"> Ada & Tobi',url=frontendBase+'/reset-password?token=fixture-token&email=ada%2Bfilm%40example.test',expiry=new Date('2026-12-08T12:30:00Z'),inviteUrl='https://admin.wanzami.tv/admin/accept-invite?token=fixture-token';
const invite=(role='CONTENT_MANAGER')=>adminInviteTemplate({email:'ada@example.test',role,acceptUrl:inviteUrl,expiresAt:expiry,invitedByName:name,invitedByEmail:'owner@example.test',adminOrigin:'https://admin.wanzami.tv'});
const samples=()=>[
 verifyEmailTemplate({name,verifyUrl:url}),resetPasswordTemplate({name,resetUrl:url}),welcomeEmailTemplate({name}),invite(),
 buildAccountVerificationReminderEmail({userName:name,verifyUrl:url}).html,
 buildPpvThankYouEmail({userName:name,purchasedTitle:{id:170,name},accessExpiresAt:expiry}).html,
 buildPpvPendingReminderEmail({userName:name,title:{id:170,name,ppvPriceNaira:2500}}).html,
 buildNewUserPromoEmail({userName:name,titles:[{id:170,name,ppvPriceNaira:2500}]}).html,
 buildPlatformRefreshEmailTemplate({name,unsubscribeUrl:'https://api.wanzami.tv/optout/fixture'}).html,
 supportTicketEmail({email:'ada@example.test',subject:name,message:name+'\nSecond line',adminOrigin:'https://admin.wanzami.tv'}),supportReplyEmail({subject:name,message:name+'\nSecond line'})
];
test('all eleven notification templates share Cinema branding and escape personal content',()=>{
 for(const html of samples()){
  for(const token of ['#0c0d0f','#fd7e14','/media/mark.png','name="viewport"','role="presentation"','African stories. Global stage.'])assert.ok(html.includes(token),token);
  assert.ok(!html.includes('<img src=x'));assert.ok(html.includes('&lt;img src=x'));
  assert.doesNotMatch(html,/assets\.wanzami\.com|unsplash|Call Sheet|Courier New|Scene 01|Sacred Pulse|&rarr;/i);assert.ok(Buffer.byteLength(html)<100*1024);
 }
});
test('security emails preserve complete token query and correct expiry copy',()=>{
 const html=resetPasswordTemplate({name:'Ada',resetUrl:url});assert.equal((html.match(/token=fixture-token&amp;email=ada%2Bfilm%40example.test/g)||[]).length,2);assert.match(html,/expires in 1 hour/);assert.match(html,/password will stay the same/);assert.ok(emailPlainText(html).includes(url));
 assert.match(verifyEmailTemplate({name:'Ada',verifyUrl:url}),/expires in 24 hours/);assert.match(buildAccountVerificationReminderEmail({verifyUrl:url}).html,/expires in 24 hours/);
});
test('all admin roles keep recipient, inviter, accept URL and exact Lagos expiry',()=>{
 for(const role of ['SUPER_ADMIN','CONTENT_MANAGER','BLOG_EDITOR','MODERATOR','SUPPORT','FINANCE','ANALYTICS','OPS'])for(const value of [roleLabel(role),'ada@example.test','owner@example.test',inviteUrl,'8 December 2026','13:30 (Lagos time)','Keep it private'])assert.ok(invite(role).includes(value),value);
});
test('unsafe URL schemes are rejected, valid query strings retained',()=>{
 for(const value of ['javascript:alert(1)','data:text/html,bad','https://name:password@example.test'])assert.equal(emailUrl(value),frontendBase);
 assert.equal(emailUrl('https://example.test/p?token=a&email=x%2By%40example.test'),'https://example.test/p?token=a&amp;email=x%2By%40example.test');
});
test('film cards use stills or text, retain real access date and display database price',()=>{
 const receipt=buildPpvThankYouEmail({purchasedTitle:{id:170,name:'Real film',posterUrl:'https://example.test/poster.jpg'},accessExpiresAt:expiry}).html;assert.ok(!receipt.includes('poster.jpg'));assert.match(receipt,/8 December 2026/);assert.ok(receipt.includes('/title/170'));
 const promo=buildNewUserPromoEmail({titles:[{id:170,name:'Real film',ppvPriceNaira:2500,thumbnailUrl:frontendBase+'/stills/ruin-hero.webp'}]}).html;assert.match(promo,/₦2,500/);assert.ok(promo.includes('/stills/ruin-hero.webp'));assert.doesNotMatch(buildPpvPendingReminderEmail({title:{id:170,name:'Film'}}).html,/undefined|null/);
});
test('campaign replacement is escaped and literal, support line breaks retained',()=>{
 assert.equal(personaliseEmailHtml('<p>{{name}} {{email}}</p>',{name:'$& <script>bad</script>',email:'ada&film@example.test'}),'<p>$&amp; &lt;script&gt;bad&lt;/script&gt; ada&amp;film@example.test</p>');assert.match(supportReplyEmail({subject:'Film',message:'Hello\n<iframe>bad</iframe>'}),/Hello<br\/>&lt;iframe&gt;/);
});
test('multipart HTML and plain-text email renders correctly without SMTP delivery',async()=>{
 const html=resetPasswordTemplate({name:'Ada',resetUrl:url}),transport=nodemailer.createTransport({streamTransport:true,buffer:true,newline:'unix'});const result=await transport.sendMail({from:'Wanzami <no-reply@example.test>',to:'ada@example.test',subject:'Reset your Wanzami password',html,text:emailPlainText(html)});const parsed=await simpleParser(result.message);assert.match(parsed.html as string,/Reset password/);assert.ok(parsed.text!.includes(url));assert.ok(!parsed.text!.includes('<table'));assert.ok(!parsed.text!.includes('display:none'));
});
test('marketing opt-out remains a named link; security email has no unsubscribe action',()=>{
 assert.match(buildPlatformRefreshEmailTemplate({unsubscribeUrl:'https://api.wanzami.tv/optout/fixture'}).html,/href="https:\/\/api.wanzami.tv\/optout\/fixture"[^>]*>Unsubscribe<\/a>/);assert.ok(!resetPasswordTemplate({name:'Ada',resetUrl:url}).includes('>Unsubscribe</a>'));
});
