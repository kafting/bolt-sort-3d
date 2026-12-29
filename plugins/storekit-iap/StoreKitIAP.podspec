Pod::Spec.new do |s|
  s.name = 'StoreKitIAP'
  s.version = '1.0.0'
  s.summary = 'Zero-dependency native iOS StoreKit 2 Capacitor bridge for In-App Purchases'
  s.homepage = 'https://github.com/kafting/bolt-sort-3d'
  s.license = 'MIT'
  s.author = 'Lune Software'
  s.source = { :git => 'https://github.com/kafting/bolt-sort-3d.git', :tag => s.version.to_s }
  s.source_files = 'ios/*.{swift,h,m}'
  s.ios.deployment_target = '13.0'
  s.swift_version = '5.9'
  s.static_framework = true
  s.frameworks = 'StoreKit'
  s.dependency 'Capacitor'
end
