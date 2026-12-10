const swiper = new Swiper('.active-buttons', {
    effect: "fade" ,
    speed: 1300,
    allowTouchMove: false,

    navigation: {
      nextEl: '.swiper-button-next',
      prevEl: '.swiper-button-prev',
    },
    updateOnWindowResize: true
  });